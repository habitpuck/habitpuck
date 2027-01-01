// Getting to know the server, sync and what survives a restart.
#include <algorithm>
#include <cstdio>
#include <nlohmann/json.hpp>

#include "app.h"

using nlohmann::json;

namespace {
constexpr uint32_t HELLO_MS = 2500;
constexpr size_t PER_SYNC = 100;
constexpr const char* FIRMWARE = "0.1.0";

// Null if the answer is not what we expect.
json parsed(int status, const std::string& body) {
  json r = status == 200 ? json::parse(body, nullptr, false) : json();
  return r.is_object() ? r : json();
}
template <class V>
std::vector<V> listOf(const json& j, const char* key) {
  return j.contains(key) && j[key].is_array() ? j[key].get<std::vector<V>>() : std::vector<V>();
}
}  // namespace

// What the puck is and what it can do is only told when it is set up, and once more after an update.
std::string App::device(bool setup) const {
  const int battery = hal_.batteryPercent();
  json j{{"firmware", FIRMWARE}, {"batteryPercent", battery < 0 ? json(nullptr) : json(battery)}};
  if (setup) j["board"] = hal_.board();
  if (setup || told_ != FIRMWARE) {
    const Capabilities c = hal_.capabilities();
    j["capabilities"] = {{"sound", c.sound},     {"vibration", c.vibration}, {"light", c.light},
                         {"touch", c.touch},     {"buttons", c.buttons},     {"motion", c.motion},
                         {"battery", c.battery}, {"clock", c.clock},         {"display", c.display}};
  }
  return j.dump();
}

// --- saying hello ------------------------------------------------------------------

void App::announce() {
  if (waiting_ != Waiting::No) return;
  if (announceId_.empty()) {
    announceId_ = hal_.uuid();
    unsigned n = 0;
    for (char c : announceId_) n = n * 31 + unsigned(c);
    char b[8];
    snprintf(b, sizeof b, "%04u", n % 10000);
    code_ = b;
    version_++;
  }
  waiting_ = Waiting::Announce;
  requested_ = hal_.millis();
  hal_.post("/api/device/v1/announce", "",
            json{{"announceId", announceId_}, {"code", code_}, {"device", json::parse(device(true))}}.dump());
}

void App::onAnnounced(int status, const std::string& body) {
  const json r = parsed(status, body);
  if (r.is_null() != offline_) {
    offline_ = r.is_null();
    version_++;
  }
  if (r.is_null() || r.value("status", "") != "accepted") return;
  token_ = r.value("token", "");
  told_ = FIRMWARE;
  announceId_ = code_ = "";
  cfg_.revision = 0;
  persist();
  helloUntil_ = hal_.millis() + HELLO_MS;
  signal(Signal::Done, {true, true});
  show(Screen::Hello);
  requestSync();
}

void App::onResponse(int status, const std::string& body) {
  const Waiting w = waiting_;
  waiting_ = Waiting::No;
  if (w == Waiting::Announce) onAnnounced(status, body);
  if (w == Waiting::Sync) onSynced(status, body);
}

// --- sync --------------------------------------------------------------------------

std::string App::syncBody() const {
  json sessions = json::array();
  for (auto& s : queue_) {
    if (undoUntil_ && s.id == last_.id) continue;
    if (sessions.size() == PER_SYNC) break;
    sessions.push_back({{"id", s.id},
                        {"habitId", s.habitId},
                        {"finishedAt", isoDateTime(s.finishedAt, cfg_.tz)},
                        {"value", s.value},
                        {"target", s.target ? json(s.target) : json(nullptr)},
                        {"endedBy", s.endedBy},
                        {"finished", s.finished},
                        {"mode", modeName(s.mode)},
                        {"unit", s.unit.empty() ? json(nullptr) : json(s.unit)}});
  }
  return json{{"device", json::parse(device(false))}, {"configRevision", cfg_.revision}, {"sessions", sessions}}.dump();
}

void App::requestSync() {
  if (token_.empty()) return;
  if (waiting_ != Waiting::No) {
    syncAgain_ = true;
    return;
  }
  waiting_ = Waiting::Sync;
  requested_ = hal_.millis();
  hal_.post("/api/device/v1/sync", token_, syncBody());
}

// Unsent sets stay, in case the puck comes back to the same user.
void App::onRemoved() {
  token_ = "";
  const std::string language = cfg_.language;
  cfg_ = Config();
  cfg_.language = language;
  progress_.clear();
  persist();
  screen_ = Screen::Unpaired;  // whatever was going on, its habit is gone
  wake();
}

void App::onSynced(int status, const std::string& body) {
  if (status == 401) return onRemoved();
  const bool again = syncAgain_;
  syncAgain_ = false;
  const json r = parsed(status, body);
  if (r.is_null()) {
    if (!offline_) version_++;
    offline_ = true;
    return;  // the queue stays, the next wake-up tries again
  }
  // Read everything before anything changes, so a broken answer leaves the puck as it was.
  std::vector<std::string> gone;
  std::vector<Progress> progress;
  Config next;
  try {
    gone = listOf<std::string>(r, "acceptedSessionIds");
    for (auto& x : listOf<json>(r, "rejectedSessions")) gone.push_back(x.value("id", ""));
    progress = listOf<Progress>(r, "progress");
    if (r.contains("config") && r["config"].is_object()) next = r["config"].get<Config>();
  } catch (const json::exception&) {
    offline_ = true;
    version_++;
    return;
  }
  offline_ = false;
  told_ = FIRMWARE;
  auto isGone = [&](const Session& s) { return std::find(gone.begin(), gone.end(), s.id) != gone.end(); };
  queue_.erase(std::remove_if(queue_.begin(), queue_.end(), isGone), queue_.end());
  progress_ = progress;
  // Never swap habits while a set is running. The revision stays old, so the next sync brings them again.
  if (!busy() && next.revision) {
    cfg_ = next;
    cursor_ = firstOpen();
    const std::string called = unseen_;
    if (screen_ != Screen::Sleep && screen_ != Screen::Hello) {
      home();
      remindAgain(called);
    }
  }
  persist();
  version_++;
  const bool pending = std::any_of(queue_.begin(), queue_.end(), [&](const Session& s) { return !(undoUntil_ && s.id == last_.id); });
  if (again || (pending && !gone.empty())) requestSync();
}

// --- storage -----------------------------------------------------------------------

void App::persist() {
  json reminded = json::array();
  for (auto& r : reminded_) reminded.push_back({{"id", r.id}, {"day", r.day}, {"at", r.at}, {"slot", r.slot}, {"count", r.count}});
  hal_.save(json{{"token", token_},
                 {"told", told_},
                 {"config", cfg_},
                 {"progress", progress_},
                 {"queue", queue_},
                 {"unanswered", unanswered_},
                 {"reminded", reminded}}
                .dump());
}

void App::restore() {
  const json j = parsed(200, hal_.load());
  if (j.is_null()) return;
  try {
    token_ = j.value("token", "");
    told_ = j.value("told", "");
    queue_ = listOf<Session>(j, "queue");
    unanswered_ = listOf<Session>(j, "unanswered");
    for (auto& r : listOf<json>(j, "reminded"))
      reminded_.push_back(
          {r.value("id", ""), r.value("day", int64_t(0)), r.value("at", int64_t(0)), r.value("slot", 0), r.value("count", 0)});
    progress_ = listOf<Progress>(j, "progress");
    if (j.contains("config")) cfg_ = j["config"].get<Config>();
  } catch (const json::exception&) {
    // Written by another version. What could be read stays, the next sync brings the rest.
    cfg_.revision = 0;
  }
}
