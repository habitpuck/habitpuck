// Tests of firmware/core on a computer. Run with scripts/test-core.sh.
#include <cstdio>
#include <fstream>
#include <functional>
#include <nlohmann/json.hpp>
#include <sstream>

#include "../core/app.h"

using nlohmann::json;

// --- a very small test runner --------------------------------------------------------

struct Test {
  const char* name;
  std::function<void()> run;
};
static std::vector<Test>& tests() {
  static std::vector<Test> all;
  return all;
}
static int failures = 0;
struct Register {
  Register(const char* name, std::function<void()> run) { tests().push_back({name, std::move(run)}); }
};
#define JOIN2(a, b) a##b
#define JOIN(a, b) JOIN2(a, b)
#define TEST(name)                                                         \
  static void JOIN(test_, __LINE__)();                                     \
  static const Register JOIN(reg_, __LINE__){name, JOIN(test_, __LINE__)}; \
  static void JOIN(test_, __LINE__)()
#define CHECK(x)                                       \
  do {                                                 \
    if (!(x)) {                                        \
      printf("  %s:%d  %s\n", __FILE__, __LINE__, #x); \
      failures++;                                      \
    }                                                  \
  } while (0)

// --- a board without hardware --------------------------------------------------------

struct Fake : Hal {
  uint32_t ms = 1000;
  int64_t t = 0;
  int ids = 0, posts = 0, signals = 0;
  std::string saved, sent, path, token;
  Capabilities can;
  Signal last = Signal::Go;
  bool sound = false, vibration = false;
  Fake() {
    can.sound = can.vibration = can.touch = can.motion = can.battery = can.clock = true;
    can.display = 466;
  }
  uint32_t millis() override { return ms; }
  int64_t unixTime() override { return t + ms / 1000; }
  void setTime(int64_t utc) { t = utc - ms / 1000; }
  std::string uuid() override {
    char b[40];
    snprintf(b, sizeof b, "00000000-0000-4000-8000-%012d", ++ids);
    return b;
  }
  std::string load() override { return saved; }
  void save(const std::string& s) override { saved = s; }
  Capabilities capabilities() override { return can; }
  void signal(Signal s, bool a, bool b) override {
    last = s;
    sound = a;
    vibration = b;
    signals++;
  }
  int batteryPercent() override { return 80; }
  const char* board() override { return "test"; }
  void post(const char* p, const std::string& tk, const std::string& b) override {
    path = p;
    token = tk;
    sent = b;
    posts++;
  }
};

static std::string root = ".";
static const char* TZ = "CET-1CEST,M3.5.0,M10.5.0/3";
static int64_t at(int y, int m, int d, int h = 0, int mi = 0) { return daysFromCivil(y, m, d) * 86400 + h * 3600 + mi * 60; }

static json example() {
  std::ifstream f(root + "/contract/examples/sync-response.json");
  std::stringstream s;
  s << f.rdbuf();
  return json::parse(s.str());
}
/** A sync answer with the given habits and nothing done yet. */
static json answer(json habits) {
  for (auto& h : habits) {
    const json defaults{{"kind", "other"}, {"name", h["id"]}, {"goal", {{"times", 1}, {"period", "day"}}}, {"mode", "check"}, {"sets", 1}};
    for (auto& [k, v] : defaults.items())
      if (!h.contains(k)) h[k] = v;
  }
  return {{"serverTime", ""},
          {"acceptedHabitonIds", json::array()},
          {"rejectedHabitons", json::array()},
          {"progress", json::array()},
          {"config", {{"revision", 1}, {"language", "en"}, {"posixTimezone", TZ}, {"habits", habits}}}};
}
static void wait(Fake& f, App& a, int s) {
  for (int i = 0; i < s * 10; i++) {
    f.ms += 100;
    a.tick();
  }
}
/** A puck that somebody has added, with the given answer to its first sync. */
struct Puck {
  Fake f;
  App a;
  explicit Puck(const json& first, int64_t utc = at(2027, 1, 20, 6, 30)) : a((f.setTime(utc), f)) {
    a.onResponse(200, R"({"status":"accepted","puckId":"p1","token":"secret"})");
    a.onResponse(200, first.dump());
    wait(f, a, 3);
  }
  std::string idOf(int habit) const { return a.config().habits[size_t(habit)].id; }
  /** Taps on it. */
  void go(const std::string& id) {
    const auto list = a.items();
    for (size_t i = 0; i < list.size(); i++)
      if (idOf(list[i]) == id) return a.pick(int(i));
    CHECK(!"no such habit");
  }
  /** Starts it, waits, and says how it went if the puck asks. */
  void run(const std::string& id, int seconds, bool finished = true) {
    go(id);
    a.select();  // Go!
    wait(f, a, seconds);
    if (a.screen() == Screen::Ask) a.answer(finished);
  }
  State state(const std::string& id) const {
    for (auto& h : a.config().habits)
      if (h.id == id) return a.state(h);
    CHECK(!"no such habit");
    return {};
  }
  std::string current() const { return idOf(a.items()[size_t(a.cursor())]); }
};

// --- calendar ------------------------------------------------------------------------

TEST("time zones follow their rules") {
  CHECK(utcOffset(at(2027, 1, 20), TZ) == 3600);
  CHECK(utcOffset(at(2027, 7, 1), TZ) == 7200);
  CHECK(utcOffset(at(2027, 3, 28, 0, 59), TZ) == 3600 && utcOffset(at(2027, 3, 28, 1), TZ) == 7200);
  CHECK(utcOffset(at(2027, 10, 31, 0, 59), TZ) == 7200 && utcOffset(at(2027, 10, 31, 1), TZ) == 3600);
  CHECK(utcOffset(at(2027, 1, 1), "<+0530>-5:30") == 19800);
  CHECK(utcOffset(at(2027, 1, 1), "AEST-10AEDT,M10.1.0,M4.1.0/3") == 39600);
}

TEST("days, weeks and months start where the user lives") {
  CHECK(localDate(at(2026, 12, 31, 23, 30), TZ).iso() == "2027-01-01");
  CHECK(isoDateTime(at(2027, 1, 20, 6, 14), TZ) == "2027-01-20T07:14:00+01:00");
  CHECK(localDate(at(2027, 1, 20), TZ).weekday() == 3);
  CHECK(periodStart({2027, 1, 20}, 'w').iso() == "2027-01-18" && periodStart({2027, 1, 20}, 'm').iso() == "2027-01-01");
}

// --- getting to know the server ------------------------------------------------------

TEST("a new puck says hello with a code until someone adds it") {
  Fake f;
  f.setTime(at(2027, 1, 20, 6, 30));
  App a(f);
  CHECK(a.screen() == Screen::Unpaired && f.posts == 1 && f.path == "/api/device/v1/announce" && f.token.empty());
  const json hello = json::parse(f.sent);
  CHECK(a.code().size() == 4 && hello["code"] == a.code());
  CHECK(hello["device"]["capabilities"]["vibration"] == true && hello["device"]["capabilities"]["light"] == false &&
        hello["device"]["board"] == "test");
  a.onResponse(200, R"({"status":"waiting"})");
  wait(f, a, 3);
  CHECK(f.posts == 2 && json::parse(f.sent)["announceId"] == hello["announceId"]);
  a.onResponse(0, "");
  CHECK(a.offline());
  wait(f, a, 3);
  a.onResponse(200, R"({"status":"accepted","puckId":"p1","token":"secret"})");
  CHECK(a.screen() == Screen::Hello && !a.offline() && f.path == "/api/device/v1/sync" && f.token == "secret");
  a.onResponse(200, example().dump());
  CHECK(a.screen() == Screen::Hello);  // greets first
  wait(f, a, 3);
  CHECK(a.screen() == Screen::List && a.config().habits.size() == 11);
}

TEST("removed in the browser: keeps what is unsent and says hello again") {
  Puck p(example());
  p.run("breathe", 61);
  p.a.back();
  const size_t kept = p.a.queued();
  CHECK(kept > 0);
  wait(p.f, p.a, 6);
  p.a.onResponse(401, "{}");
  CHECK(p.a.screen() == Screen::Unpaired && p.a.queued() == kept && p.f.path == "/api/device/v1/announce");
}

// --- the course of a habiton -------------------------------------------------------------

TEST("every habit keeps its place when it is done, only what is of no concern today moves back") {
  Puck p(answer({{{"id", "a"}},
                 {{"id", "off"}, {"goal", {{"times", 1}, {"period", "day"}, {"days", {7}}}}},
                 {{"id", "b"}},
                 {{"id", "week"}, {"goal", {{"times", 3}, {"period", "week"}}}},
                 {{"id", "c"}, {"goal", nullptr}}}));
  auto order = [&] {
    std::string s;
    for (int i : p.a.items()) s += p.idOf(i) + " ";
    return s;
  };
  CHECK(order() == "a b week c off " && p.state("off").look == Look::Off);
  for (const char* id : {"a", "week"}) {
    CHECK(p.state(id).look == Look::Open);
    p.go(id);
    p.a.back();
    CHECK(p.state(id).look == Look::Done);
  }
  CHECK(order() == "a b week c off ");
  CHECK(!p.state("week").done);  // still two to go, but not today
}

TEST("without a target nothing is open or done, every time is counted") {
  Puck p(answer({{{"id", "coffee"}, {"goal", nullptr}}, {{"id", "read"}}}));
  CHECK(p.state("coffee").look == Look::Free && !p.state("coffee").open() && !p.a.counter());
  for (int i = 1; i <= 3; i++) {
    p.go("coffee");  // one tap each time, no matter how often
    CHECK(p.a.screen() == Screen::Result && p.state("coffee").completions == i);
    p.a.back();
  }
  CHECK(p.state("coffee").look == Look::Free);
}

TEST("a single thing to tick off makes the puck a counter") {
  Puck p(answer({{{"id", "swearing"}, {"goal", nullptr}}}));
  CHECK(p.a.counter());
  for (int i = 1; i <= 3; i++) {
    p.a.select();
    CHECK(p.a.screen() == Screen::List && p.state("swearing").completions == i);
  }
  CHECK(p.a.canUndo());
  const int posts = p.f.posts;
  p.a.undo();
  CHECK(p.state("swearing").completions == 2 && p.a.queued() == 2 && !p.a.canUndo());
  CHECK(p.f.posts == posts + 1);  // the others need not wait any longer
  p.a.undo();                     // only the last one
  CHECK(p.a.queued() == 2);
  CHECK(Puck(answer({{{"id", "water"}, {"goal", {{"times", 8}, {"period", "day"}}}}})).a.counter());
  CHECK(Puck(answer({{{"id", "sweets"}, {"goal", {{"times", 2}, {"period", "week"}, {"atMost", true}}}}})).a.counter());
  CHECK(!Puck(answer({{{"id", "floss"}}})).a.counter());  // once a day is done after once
  CHECK(!Puck(answer({{{"id", "walk"}, {"goal", nullptr}, {"mode", "stopwatch"}}})).a.counter());
}

TEST("on a door: every movement counts once, also while asleep") {
  Puck p(answer({{{"id", "fridge"}, {"goal", nullptr}, {"mode", "motion"}}}));
  p.a.motion();
  p.a.motion();  // the same door, still swinging
  CHECK(p.state("fridge").completions == 1 && p.a.last().value == 1);
  wait(p.f, p.a, 36);
  CHECK(p.a.screen() == Screen::Sleep);
  p.a.motion();
  CHECK(p.a.screen() == Screen::List && p.state("fridge").completions == 2);
  Puck two(answer({{{"id", "walk"}, {"mode", "stopwatch"}}, {{"id", "fridge"}, {"goal", nullptr}, {"mode", "motion"}}}));
  two.go("walk");
  two.a.select();
  two.a.motion();
  CHECK(two.a.screen() == Screen::Run && two.a.queued() == 0);  // nobody loses what is running
  // A tap counts as well, and there may be a limit.
  Puck less(answer({{{"id", "fridge"}, {"goal", {{"times", 2}, {"period", "day"}, {"atMost", true}}}, {"mode", "motion"}}}));
  less.a.motion();
  less.a.select();
  CHECK(less.state("fridge").completions == 2 && less.state("fridge").look == Look::Avoid);
}

TEST("a result goes away by itself") {
  Puck p(answer({{{"id", "a"}}, {{"id", "b"}}}));
  p.go("a");
  CHECK(p.a.screen() == Screen::Result);
  wait(p.f, p.a, 6);
  CHECK(p.a.screen() == Screen::List && p.a.queued() == 1);
}

TEST("buttons move a focus, a finger does not need one") {
  Puck p(answer({{{"id", "a"}}, {{"id", "b"}}, {{"id", "c"}}}));
  CHECK(!p.a.focused());
  p.a.select();  // shows what is next, nothing is done by accident
  CHECK(p.a.focused() && p.current() == "a" && p.a.queued() == 0);
  p.a.next();
  p.a.next();
  p.a.next();
  CHECK(p.current() == "a");
  p.a.prev();
  CHECK(p.current() == "c");
  p.a.select();
  CHECK(p.a.screen() == Screen::Result && p.a.last().habitId == "c");
  p.a.back();
  CHECK(!p.a.focused());
  p.a.next();
  CHECK(p.current() == "a");  // the first one that is open
}

TEST("six on a page, the first page with something to do comes first") {
  json many = json::array();
  for (int i = 0; i < 10; i++) many.push_back({{"id", "h" + std::to_string(i)}});
  Puck p(answer(many));
  CHECK(p.a.pageStart() == 0);
  p.a.page(1);
  CHECK(p.a.pageStart() == 6);
  p.a.page(1);
  CHECK(p.a.pageStart() == 0);
  for (int i = 0; i < 6; i++) {
    p.a.pick(i);
    p.a.back();
  }
  CHECK(p.a.pageStart() == 6);
  p.a.wake();
  CHECK(p.a.pageStart() == 6);
  p.a.setPerPage(8);  // for trying it out
  CHECK(p.a.pageStart() == 0);
  p.a.page(1);
  CHECK(p.a.pageStart() == 8);
  Puck few(answer({{{"id", "a"}}, {{"id", "b"}}}));
  few.a.page(1);
  CHECK(few.a.pageStart() == 0 && !few.a.focused());
}

TEST("a tap on something that is done asks before it counts again") {
  Puck p(answer({{{"id", "tick"}}, {{"id", "words"}, {"mode", "count"}, {"target", 1000}, {"unit", "words"}}}));
  p.go("tick");
  p.a.back();
  p.go("tick");
  CHECK(p.a.screen() == Screen::Ready && p.a.queued() == 1);
  p.a.back();
  CHECK(p.a.screen() == Screen::List && p.a.queued() == 1);
  p.go("tick");
  p.a.select();
  CHECK(p.a.screen() == Screen::Result && p.a.queued() == 2);
}

TEST("counting: a missed number is stored but does not count, undo removes it") {
  Puck p(example());
  p.go("push-ups");
  CHECK(p.a.screen() == Screen::Count);
  p.a.adjust(-2);
  p.a.select();
  CHECK(p.a.screen() == Screen::Result && !p.a.last().counts());
  CHECK(json::parse(p.f.saved)["open"].size() == 1 && p.a.queued() == 0);  // two more rounds to go
  p.a.undo();
  CHECK(json::parse(p.f.saved)["open"].empty());
  const int before = p.state("push-ups").completions;
  for (int i = 1; i <= 3; i++) {
    p.go("push-ups");
    p.a.select();
    p.a.back();
    CHECK(p.state("push-ups").rounds == i % 3 && p.state("push-ups").completions == before + i / 3);
  }
  CHECK(p.a.config().habits[2].unit.empty());
}

// What the puck hands in once nobody can undo it any more.
static json handedIn(Puck& p) {
  wait(p.f, p.a, 6);
  p.a.onResponse(0, "");
  p.a.wake();
  return json::parse(p.f.sent)["habitons"];
}
static const json THREE = {{"id", "hang"}, {"mode", "countdown"}, {"target", 60}, {"sets", 3}};

TEST("all rounds are one habiton, the breaks between them are not part of it") {
  Puck p(answer({THREE}), at(2027, 1, 20, 6, 30));
  for (int i = 0; i < 3; i++) {
    p.run("hang", 61);
    p.a.back();
    wait(p.f, p.a, 20);
  }
  const json all = handedIn(p);
  CHECK(all.size() == 1 && all[0]["duration"] == 180 && all[0]["onTarget"] == true && all[0]["count"] == nullptr);
  const std::string start = all[0]["startedAt"], end = all[0]["endedAt"];
  CHECK(start.substr(0, 16) == "2027-01-20T07:30" && end.substr(0, 16) == "2027-01-20T07:33" && all[0]["loggedAt"] == end);
  CHECK(p.state("hang").done && p.state("hang").rounds == 0);
}

TEST("two rounds of three are an attempt, once nobody comes back for an hour") {
  Puck p(answer({THREE}));
  for (int i = 0; i < 2; i++) {
    p.run("hang", 61);
    p.a.back();
  }
  App again(p.f);  // survives a restart
  CHECK(again.queued() == 0 && again.state(again.config().habits[0]).rounds == 2);
  CHECK(handedIn(p).empty());
  p.f.t += 50 * 60;
  p.a.wake();
  CHECK(p.a.queued() == 0 && p.state("hang").rounds == 2);
  p.f.t += 11 * 60;
  const json all = handedIn(p);
  CHECK(all.size() == 1 && all[0]["duration"] == 120 && all[0]["onTarget"] == false && all[0]["status"] == "finished");
  CHECK(!p.state("hang").done && p.state("hang").rounds == 0);
}

TEST("one weak round makes it an attempt, undo takes back only the last one") {
  Puck p(answer({THREE}));
  p.run("hang", 61);
  p.a.back();
  p.go("hang");
  p.a.select();
  wait(p.f, p.a, 43);
  p.a.select();
  CHECK(!p.a.last().counts() && p.state("hang").rounds == 2);
  p.a.undo();
  CHECK(p.state("hang").rounds == 1);
  p.run("hang", 61, false);
  p.a.back();
  p.run("hang", 61);
  CHECK(p.a.queued() == 1);
  p.a.undo();
  CHECK(p.a.queued() == 0 && p.state("hang").rounds == 2);
  p.run("hang", 61);
  p.a.back();
  const json all = handedIn(p);
  CHECK(all.size() == 1 && all[0]["duration"] == 180 && all[0]["onTarget"] == false);
}

TEST("called off: the phone rang, so it was started and nothing came of it") {
  Puck p(answer({{{"id", "squat"}, {"mode", "stopwatch"}}, THREE}));
  p.go("squat");
  p.a.select();
  wait(p.f, p.a, 2);
  p.a.back();  // a slip of the finger
  CHECK(p.a.screen() == Screen::List && p.a.queued() == 0);
  p.go("squat");
  p.a.select();
  wait(p.f, p.a, 38);
  p.a.back();
  CHECK(p.a.screen() == Screen::List && p.a.queued() == 1 && p.state("squat").look == Look::Open);
  const json x = handedIn(p)[0];
  CHECK(x["status"] == "canceled" && x["duration"] == nullptr && x["onTarget"] == nullptr && x["startedAt"] != nullptr);
  p.a.onResponse(0, "");
  p.run("hang", 61);
  p.a.back();
  p.go("hang");
  p.a.select();
  wait(p.f, p.a, 30);
  p.a.back();  // the round before is still worth something
  CHECK(p.a.queued() == 1 && p.state("hang").rounds == 1);
}

TEST("a tap has a moment, a number has a unit, and neither has a duration") {
  Puck p(answer(
      {{{"id", "water"}}, {{"id", "push-ups"}, {"mode", "count"}, {"target", 10}}, {{"id", "ride"}, {"mode", "count"}, {"unit", "km"}}}));
  p.go("water");
  p.a.back();
  for (const char* id : {"push-ups", "ride"}) {
    p.go(id);
    p.a.select();
    p.a.back();
  }
  const json all = handedIn(p);
  for (auto& x : all) CHECK(x["startedAt"] == nullptr && x["endedAt"] != nullptr && x["duration"] == nullptr);
  CHECK(all[0]["count"] == nullptr && all[0]["unit"] == nullptr && all[0]["onTarget"] == nullptr);
  CHECK(all[1]["count"] == 10 && all[1]["unit"] == "times" && all[1]["onTarget"] == true);
  CHECK(all[2]["count"] == 1 && all[2]["unit"] == "km" && all[2]["onTarget"] == nullptr);
}

TEST("what an older version has not sent yet is not lost") {
  Puck p(answer({{{"id", "hang"}, {"mode", "countdown"}, {"target", 60}}}));
  json old = json::parse(p.f.saved);
  const json set{{"id", "00000000-0000-4000-8000-00000000000a"},
                 {"habitId", "hang"},
                 {"endedBy", "user"},
                 {"at", at(2027, 1, 20, 6)},
                 {"value", 43},
                 {"target", 60},
                 {"finished", true},
                 {"mode", "countdown"},
                 {"unit", ""}};
  old["queue"] = {set};
  old.erase("habitons");
  p.f.saved = old.dump();
  App now(p.f);
  CHECK(now.queued() == 1);
  const json x = json::parse(p.f.sent)["habitons"][0];
  CHECK(x["duration"] == 43 && x["onTarget"] == false && x["startedAt"] == "2027-01-20T06:59:17+01:00");
}

TEST("counting without a target: starts at one, and the steps grow") {
  Puck p(answer({{{"id", "pages"}, {"mode", "count"}, {"target", nullptr}, {"unit", "pages"}}}));
  p.go("pages");
  CHECK(p.a.screen() == Screen::Count && p.a.count() == 1);
  p.a.adjust(-1);
  CHECK(p.a.count() == 1);
  for (int i = 0; i < 49; i++) p.a.adjust(1);
  CHECK(p.a.count() == 50);
  p.a.adjust(1);
  CHECK(p.a.count() == 55);
  p.a.select();
  CHECK(p.a.last().value == 55 && p.a.last().target == 0 && p.a.last().counts());
}

TEST("counting goes in steps that suit the number") {
  Puck p(answer({{{"id", "words"}, {"mode", "count"}, {"target", 1000}, {"unit", "words"}},
                 {{"id", "pages"}, {"mode", "count"}, {"target", 20}, {"unit", "pages"}}}));
  p.go("words");
  CHECK(p.a.count() == 1000 && p.a.habit()->unit == "words");
  p.a.adjust(-1);
  CHECK(p.a.count() == 950);
  p.a.adjust(-100);
  CHECK(p.a.count() == 50);  // never nothing at all
  p.a.adjust(30);
  p.a.next();  // a button counts, too
  CHECK(p.a.count() == 1600);
  p.a.back();
  p.go("pages");
  p.a.prev();
  CHECK(p.a.count() == 19);
}

TEST("countdown: ready, go, and the question at the end") {
  Puck p(example());
  p.go("breathe");
  CHECK(p.a.screen() == Screen::Ready);
  wait(p.f, p.a, 5);
  CHECK(p.a.screen() == Screen::Ready);  // waits for Go!
  p.a.select();
  CHECK(p.a.screen() == Screen::Run && p.f.last == Signal::Go);
  wait(p.f, p.a, 61);
  CHECK(p.a.screen() == Screen::Ask && p.a.queued() == 0 && p.a.saysYes());
  p.a.select();
  CHECK(p.a.screen() == Screen::Result && p.a.last().value == 60 && p.a.last().counts());
}

TEST("not finished after all: stored, does not count") {
  Puck p(example());
  const int before = p.state("breathe").completions;
  p.go("breathe");
  p.a.select();
  wait(p.f, p.a, 61);
  p.a.next();  // moves to "no"
  CHECK(!p.a.saysYes());
  p.a.select();
  CHECK(p.a.screen() == Screen::Result && p.a.queued() == 1 && !p.a.last().counts() && p.f.last == Signal::Missed);
  p.a.again();
  CHECK(p.a.screen() == Screen::Ready);
  p.a.back();
  CHECK(p.state("breathe").completions == before);
  wait(p.f, p.a, 6);
  p.a.onResponse(0, "");
  p.a.wake();
  const json sent = json::parse(p.f.sent)["habitons"][0];
  CHECK(sent["onTarget"] == false && sent["status"] == "finished" && sent["trackMode"] == "countdown" && sent["duration"] == 60);
}

TEST("without an answer for seven seconds the puck goes on by itself") {
  Puck p(example());
  p.go("breathe");
  CHECK(p.a.screen() == Screen::Ready);
  wait(p.f, p.a, 6);
  CHECK(p.a.screen() == Screen::Ready && p.a.timeToDecide() > 0.f);
  wait(p.f, p.a, 2);
  CHECK(p.a.screen() == Screen::List && p.a.queued() == 0);  // nobody said go
  p.go("breathe");
  p.a.select();
  wait(p.f, p.a, 65);
  CHECK(p.a.screen() == Screen::Ask);
  wait(p.f, p.a, 3);
  CHECK(p.a.last().counts() && p.a.last().habitId == "breathe");  // did you finish? yes
}

TEST("a number that nobody confirms is taken as it stands, seven seconds after the last change") {
  Puck p(answer({{{"id", "pages"}, {"mode", "count"}, {"target", 20}}}));
  p.a.select();
  CHECK(p.a.screen() == Screen::Count);
  wait(p.f, p.a, 5);
  p.a.adjust(2);
  wait(p.f, p.a, 5);
  CHECK(p.a.screen() == Screen::Count);
  wait(p.f, p.a, 3);
  CHECK(p.a.screen() == Screen::Result && p.a.last().value == 22);
}

TEST("the question comes again after a restart") {
  Puck p(example());
  p.go("breathe");
  p.a.select();
  wait(p.f, p.a, 61);
  CHECK(p.a.screen() == Screen::Ask && p.a.queued() == 0);
  App again(p.f);
  CHECK(again.screen() == Screen::Ask && again.habit()->id == "breathe");
  again.answer(true);
  CHECK(again.queued() == 1 && again.last().counts());
}

TEST("removed while the question is open: the time is not lost") {
  Puck p(example());
  p.go("breathe");
  p.a.select();
  wait(p.f, p.a, 61);
  p.a.wake();
  p.a.onResponse(401, "{}");
  CHECK(p.a.screen() == Screen::Unpaired && p.a.habit() == nullptr);
  p.a.onResponse(200, R"({"status":"accepted","puckId":"p2","token":"other"})");
  p.a.onResponse(200, answer({{{"id", "floss"}}}).dump());
  wait(p.f, p.a, 3);
  CHECK(p.a.screen() == Screen::List && p.a.queued() == 1);
}

TEST("stopped early: 40 of 60 s is stored and does not count, a slip of the finger leaves nothing") {
  Puck p(example());
  const int before = p.state("stand-on-one-leg").completions;
  p.go("stand-on-one-leg");
  p.a.select();
  wait(p.f, p.a, 2);
  p.a.motion();  // still putting the puck away
  CHECK(p.a.screen() == Screen::Run);
  p.a.select();
  CHECK(p.a.screen() == Screen::List && p.a.queued() == 0);
  p.go("stand-on-one-leg");
  p.a.select();
  wait(p.f, p.a, 40);
  p.a.motion();
  CHECK(p.a.last().value >= 39 && p.a.last().value < 60 && !p.a.last().counts());
  p.a.back();
  p.run("stand-on-one-leg", 61);
  CHECK(p.a.last().counts());
  p.a.back();
  CHECK(p.state("stand-on-one-leg").completions == before + 1);
}

TEST("a stopwatch has no target, whatever it records counts") {
  Puck p(example());
  p.go("walk");
  CHECK(p.a.screen() == Screen::Ready);
  p.a.select();
  wait(p.f, p.a, 3700);
  CHECK(p.a.screen() == Screen::Run);
  p.a.select();
  CHECK(p.a.screen() == Screen::Result && p.a.last().counts() && p.a.last().value >= 3699 && p.a.last().target == 0);
}

TEST("whatever changes in the browser, what is running goes on") {
  Puck p(example());
  p.go("breathe");
  p.a.select();
  wait(p.f, p.a, 10);
  p.a.wake();
  json other = answer({{{"id", "floss"}}});
  other["config"]["revision"] = 99;
  p.a.onResponse(200, other.dump());
  CHECK(p.a.screen() == Screen::Run && p.a.config().revision != 99);
  wait(p.f, p.a, 51);
  CHECK(p.a.screen() == Screen::Ask);
}

// --- something to avoid -----------------------------------------------------------------

TEST("a habit to avoid is never open or done, it is only noted when it happens") {
  json r = answer({{{"id", "alcohol"}, {"goal", {{"times", 1}, {"period", "month"}, {"atMost", true}}}},
                   {{"id", "sweets"}, {"goal", {{"times", 0}, {"period", "day"}, {"atMost", true}}}},
                   {{"id", "off"}, {"goal", {{"times", 1}, {"period", "day"}, {"days", {7}}}}},
                   {{"id", "read"}}});
  r["progress"] = {{{"type", "habit"},
                    {"id", "alcohol"},
                    {"date", "2027-01-20"},
                    {"periodStart", "2027-01-01"},
                    {"completions", 1},
                    {"lastCompleted", "2027-01-08"}}};
  Puck p(r);
  CHECK(p.idOf(p.a.items()[0]) == "read" && p.idOf(p.a.items()[1]) == "alcohol" && p.idOf(p.a.items()[3]) == "off");
  const State before = p.state("alcohol");
  CHECK(before.look == Look::Avoid && !before.open() && !before.done && before.since == 12 && before.completions == 1);
  CHECK(p.state("sweets").since == -1 && p.state("sweets").look == Look::Avoid);
  p.go("alcohol");
  CHECK(p.a.screen() == Screen::Ready && p.a.queued() == 0);  // never by accident
  const int signals = p.f.signals;
  p.a.select();
  CHECK(p.a.screen() == Screen::Result && p.f.signals == signals);  // nothing to celebrate
  p.a.back();
  CHECK(p.state("alcohol").completions == 2 && p.state("alcohol").since == 0 && p.state("alcohol").look == Look::Avoid);
  CHECK(!p.a.focused() && p.idOf(p.a.items()[1]) == "alcohol");
  App again(p.f);
  CHECK(again.config().habits[1].goal.atMost && again.config().habits[1].goal.times == 0);
  CHECK(p.a.nextReminder() == 0);
}

// --- interval timers -------------------------------------------------------------------

static json interval(const char* unit, int rounds, std::vector<std::pair<const char*, int>> steps) {
  json s = json::array();
  for (auto& [type, length] : steps) s.push_back({{"type", type}, {"name", nullptr}, {"length", length}});
  return {{"unit", unit}, {"rounds", rounds}, {"steps", s}};
}

TEST("an interval timer goes from step to step, without a break at the very end") {
  Puck p(answer({{{"id", "work"},
                  {"mode", "interval"},
                  {"endSignals", {"sound"}},
                  {"interval", interval("minutes", 3, {{"work", 20}, {"rest", 5}})}}}));
  const Interval& i = p.a.config().habits[0].interval;
  CHECK(i.total() == 70 * 60);
  p.go("work");
  CHECK(p.a.screen() == Screen::Ready);
  p.a.select();
  wait(p.f, p.a, 20 * 60 - 1);
  CHECK(p.a.phase().step == 0 && p.f.last == Signal::Go);
  wait(p.f, p.a, 2);
  CHECK(p.a.phase().step == 1 && p.a.phase().round == 0 && p.f.last == Signal::Step && p.f.sound && !p.f.vibration);
  wait(p.f, p.a, 5 * 60);
  CHECK(p.a.phase().step == 0 && p.a.phase().round == 1 && p.a.phase().lengthMs == 20 * 60 * 1000);
  wait(p.f, p.a, 45 * 60);
  CHECK(p.a.screen() == Screen::Ask && p.f.last == Signal::Done);
  p.a.answer(true);
  CHECK(p.a.last().value == 70 * 60 && p.a.last().counts());
  CHECK(i.worked(70 * 60) == 60 * 60 && i.worked(24 * 60) == 20 * 60 && i.worked(30 * 60) == 25 * 60);  // breaks are no work
  App again(p.f);
  CHECK(again.config().habits[0].interval.total() == 70 * 60 && again.config().habits[0].interval.steps[1].length == 5);
}

TEST("box breathing: every step counts, also the last one") {
  Puck p(example());
  const auto& habits = p.a.config().habits;
  const Interval& box = habits[6].interval;
  CHECK(box.unit == Unit::Counts && box.steps.size() == 4 && box.total() == 8 * 16);
  CHECK(box.at(0).step == 0 && box.at(3999).step == 0 && box.at(4000).step == 1 && box.at(17000).round == 1);
  CHECK(box.at(8 * 16000 + 500).round == 7 && box.at(8 * 16000 + 500).step == 3);  // never beyond the end
  CHECK(Interval().at(5000).number == 0);
}

// --- signals ---------------------------------------------------------------------------

TEST("only the end of a countdown makes itself heard") {
  const json loud = {"sound", "vibration"};
  Puck p(answer({{{"id", "tick"}, {"endSignals", loud}},
                 {{"id", "down"}, {"mode", "countdown"}, {"target", 5}, {"endSignals", loud}},
                 {{"id", "up"}, {"mode", "stopwatch"}},
                 {{"id", "quiet"}, {"mode", "countdown"}, {"target", 5}, {"endSignals", json::array()}}}));
  p.go("tick");
  CHECK(p.f.last == Signal::Done && !p.f.sound && !p.f.vibration);  // whoever taps is looking already
  p.a.back();
  p.go("down");
  p.a.select();
  CHECK(!p.f.sound);
  wait(p.f, p.a, 6);
  CHECK(p.a.screen() == Screen::Ask && p.f.last == Signal::Done && p.f.sound && p.f.vibration);
  p.a.answer(true);
  CHECK(!p.f.sound);  // the answer needs none
  p.a.back();
  p.run("up", 9);
  p.a.select();
  CHECK(p.a.last().value >= 8 && !p.f.sound);
  p.a.back();
  p.go("quiet");
  p.a.select();
  wait(p.f, p.a, 6);
  CHECK(p.f.last == Signal::Done && !p.f.sound && !p.f.vibration);  // a board with lights can still take part
}

TEST("a missing part is skipped, never replaced") {
  Puck p(answer({{{"id", "down"}, {"mode", "countdown"}, {"target", 5}, {"endSignals", {"sound"}}}}));
  p.f.can.sound = false;
  p.go("down");
  p.a.select();
  wait(p.f, p.a, 6);
  CHECK(p.f.last == Signal::Done && !p.f.sound && !p.f.vibration);
}

// --- sync and storage ------------------------------------------------------------------

TEST("a failed sync keeps the queue, a restart keeps everything, nothing is sent twice") {
  Puck p(example());
  p.run("breathe", 61);
  p.a.back();
  wait(p.f, p.a, 6);
  CHECK(p.a.queued() == 1);
  p.a.onResponse(0, "");
  CHECK(p.a.offline() && p.a.queued() == 1);
  App again(p.f);
  CHECK(again.queued() == 1 && again.config().habits.size() == 11);
  CHECK(json::parse(p.f.saved)["config"] == json(again.config()));
  json ok = example();
  ok["config"] = nullptr;
  ok["acceptedHabitonIds"] = {json::parse(p.f.sent)["habitons"][0]["id"]};
  again.onResponse(200, ok.dump());
  CHECK(again.queued() == 0 && !again.offline());
}

TEST("what it can do is told once, and again after an update") {
  Puck p(example());
  const json usual = json::parse(p.f.sent)["device"];
  CHECK(usual.contains("firmware") && usual.contains("batteryPercent") && !usual.contains("capabilities") && !usual.contains("board"));
  json before = json::parse(p.f.saved);
  before["told"] = "0.0.1";
  p.f.saved = before.dump();
  App updated(p.f);
  CHECK(json::parse(p.f.sent)["device"]["capabilities"]["touch"] == true);
  updated.onResponse(200, example().dump());
  updated.wake();
  CHECK(!json::parse(p.f.sent)["device"].contains("capabilities"));
}

TEST("offline into the next day: daily progress starts again, monthly stays") {
  Puck p(example());
  p.f.t += 86400;
  p.a.tick();
  CHECK(p.state("breathe").completions == 0);
  CHECK(p.state("call-a-friend").completions == 2);
  CHECK(p.state("push-ups").completions == 1);
}

TEST("whatever a newer server knows falls back to something neutral") {
  json newer = example();
  newer["config"]["habits"][0]["kind"] = "juggling";
  newer["config"]["habits"][0]["trigger"] = {{"type", "fullmoon"}};
  newer["config"]["language"] = "fi";
  Puck p(newer);
  CHECK(p.a.config().habits[0].kind == KIND_OTHER && p.a.config().habits[0].trigger.type == Cue::None);
  App again(p.f);
  CHECK(again.config().language == "fi");  // survives a restart
}

TEST("garbage from the server or in the storage does not hurt") {
  Puck p(example());
  for (const char* bad : {"<html>", "[]", R"({"progress":[{"id":7}]})", R"({"acceptedHabitonIds":[1]})"}) {
    p.a.wake();
    p.a.onResponse(200, bad);
    CHECK(p.a.offline() && p.a.config().habits.size() == 11);
  }
  Fake f;
  f.saved = R"({"token":"secret","config":{"habits":[{"id":7}]}})";
  App a(f);
  CHECK(a.screen() == Screen::Hello && f.token == "secret");  // still knows its server and asks for its habits
}

TEST("knows the time of day, and says so if nobody has set the clock") {
  Puck p(example(), at(2027, 1, 20, 6, 30));
  CHECK(p.a.clock() == 7 * 60 + 30);  // one hour ahead of UTC
  p.f.setTime(at(2027, 7, 20, 22, 5));
  CHECK(p.a.clock() == 5);  // two in summer, and it is tomorrow already
}

TEST("sleeps after half a minute, wakes on a tap") {
  Puck p(example());
  wait(p.f, p.a, 31);
  CHECK(p.a.screen() == Screen::Sleep);
  p.a.select();
  CHECK(p.a.screen() == Screen::List);
}

// --- rhythm and triggers -----------------------------------------------------------------

TEST("every few days counts from the last time, also offline") {
  json r = answer({{{"id", "plants"}, {"goal", {{"times", 1}, {"period", "day"}, {"every", 3}}}}});
  r["progress"] = {{{"type", "habit"},
                    {"id", "plants"},
                    {"date", "2027-01-20"},
                    {"periodStart", "2027-01-20"},
                    {"completions", 0},
                    {"lastCompleted", "2027-01-18"}}};
  Puck p(r);
  CHECK(p.state("plants").done && p.state("plants").nextIn == 1);
  p.f.t += 86400;
  CHECK(p.state("plants").open());
  p.go("plants");
  p.a.back();
  CHECK(p.state("plants").done && p.state("plants").nextIn == 3 && p.state("plants").doneToday == 1);
  p.f.t += 2 * 86400;
  CHECK(!p.state("plants").open() && p.state("plants").nextIn == 1);
  p.f.t += 86400;
  CHECK(p.state("plants").open());
}

TEST("after one habit the puck offers the one that follows it") {
  Puck p(answer(
      {{{"id", "stretch"}}, {{"id", "read"}}, {{"id", "floss"}, {"trigger", {{"type", "after"}, {"text", "Read"}, {"habitId", "read"}}}}}));
  CHECK(!p.a.focused());
  p.go("read");
  p.a.back();
  CHECK(p.a.focused() && p.current() == "floss");
  p.a.select();
  CHECK(p.a.last().habitId == "floss");
  p.a.back();
  CHECK(!p.a.focused());
}

// --- reminders -----------------------------------------------------------------------------

static json reminding(std::vector<std::string> times, json goal, std::vector<std::string> signals = {"vibration"}) {
  return answer({{{"id", "read"}, {"goal", goal}, {"reminder", {{"times", times}, {"text", "One page?"}, {"signals", signals}}}}});
}
static const json DAILY = {{"times", 1}, {"period", "day"}};

TEST("reminds at its time, twice more, only while open") {
  Puck p(reminding({"17:00"}, DAILY), at(2027, 1, 21, 15, 58));
  CHECK(p.a.nextReminder() == at(2027, 1, 21, 16, 0));  // Berlin is an hour ahead
  wait(p.f, p.a, 60);
  CHECK(p.a.screen() != Screen::Remind);
  wait(p.f, p.a, 61);
  CHECK(p.a.screen() == Screen::Remind && p.a.habit()->id == "read" && p.a.alsoOpen() == 0);
  CHECK(p.f.last == Signal::Remind && !p.f.sound && p.f.vibration);
  p.a.back();
  App again(p.f);
  again.onResponse(0, "");
  wait(p.f, again, 2);
  CHECK(again.screen() == Screen::List);  // a restart does not remind again
  for (int i = 0; i < 2; i++) {
    p.f.t += 45 * 60;
    wait(p.f, again, 2);
    CHECK(again.screen() == Screen::Remind);
    again.back();
  }
  CHECK(again.nextReminder() == at(2027, 1, 22, 16, 0));  // three times are enough
}

TEST("a finished habit is not reminded of") {
  Puck p(reminding({"17:00"}, DAILY), at(2027, 1, 21, 15, 0));
  p.go("read");
  p.a.back();
  CHECK(p.a.nextReminder() == at(2027, 1, 22, 16, 0));
  p.f.setTime(at(2027, 1, 21, 16, 1));
  wait(p.f, p.a, 2);
  CHECK(p.a.screen() != Screen::Remind);
}

TEST("several times a day: each time asks for one more") {
  Puck p(reminding({"08:00", "12:00", "18:00"}, {{"times", 3}, {"period", "day"}}), at(2027, 1, 21, 6, 0));
  CHECK(p.a.nextReminder() == at(2027, 1, 21, 7, 0));
  p.go("read");
  p.a.back();
  CHECK(p.a.nextReminder() == at(2027, 1, 21, 11, 0));
  p.f.setTime(at(2027, 1, 21, 11, 30));  // woken late, still in time
  wait(p.f, p.a, 2);
  CHECK(p.a.screen() == Screen::Remind);
  p.a.back();
  p.f.setTime(at(2027, 1, 21, 16, 59));  // the noon one has expired
  CHECK(p.a.nextReminder() == at(2027, 1, 21, 17, 0));
}

TEST("reminders keep to weekdays, weeks and every few days") {
  Puck work(reminding({"17:00"}, {{"times", 1}, {"period", "day"}, {"days", {1, 2, 3, 4, 5}}}), at(2027, 1, 23, 12));  // Saturday
  CHECK(work.a.nextReminder() == at(2027, 1, 25, 16, 0));
  Puck week(reminding({"17:00"}, {{"times", 3}, {"period", "week"}}), at(2027, 1, 20, 12));
  week.go("read");
  week.a.back();
  CHECK(week.a.nextReminder() == at(2027, 1, 21, 16, 0));  // done once today is enough for today
  Puck third(reminding({"17:00"}, {{"times", 1}, {"period", "day"}, {"every", 3}}), at(2027, 1, 20, 12));
  third.go("read");
  third.a.back();
  CHECK(third.a.nextReminder() == at(2027, 1, 23, 16, 0));
}

TEST("several habits at the same time make one reminder") {
  json r = reminding({"17:00"}, DAILY, {});
  json other = r["config"]["habits"][0];
  other["id"] = "write";
  other["reminder"]["signals"] = {"sound"};
  r["config"]["habits"].push_back(other);
  Puck p(r, at(2027, 1, 21, 16, 0));
  wait(p.f, p.a, 1);
  CHECK(p.a.screen() == Screen::Remind && p.a.alsoOpen() == 1 && p.f.sound && !p.f.vibration);
}

TEST("a reminder that nobody has seen is still there when somebody comes") {
  const json stretch{{"id", "stretch"}, {"reminder", {{"times", {"08:00"}}, {"signals", json::array()}}}};
  Puck p(answer({stretch, {{"id", "read"}}}), at(2027, 1, 20, 6, 59));
  wait(p.f, p.a, 62);
  CHECK(p.a.screen() == Screen::Remind);
  p.a.wake();  // something was changed in the browser
  p.a.onResponse(200, answer({{{"id", "read"}}, stretch}).dump());
  CHECK(p.a.screen() == Screen::Remind && p.a.habit()->id == "stretch");
  wait(p.f, p.a, 31);
  CHECK(p.a.screen() == Screen::Sleep);
  p.a.select();
  CHECK(p.a.screen() == Screen::Remind && p.a.habit()->id == "stretch");
  p.a.back();  // seen
  wait(p.f, p.a, 31);
  p.a.select();
  CHECK(p.a.screen() == Screen::List);
}

TEST("without a target it reminds until it is done once, something to avoid is only a note") {
  Puck p(reminding({"17:00"}, nullptr), at(2027, 1, 21, 16, 0));
  wait(p.f, p.a, 1);
  CHECK(p.a.screen() == Screen::Remind && p.a.habit()->reminder.text == "One page?");
  p.a.select();
  CHECK(p.a.queued() == 1 && p.a.nextReminder() == at(2027, 1, 22, 16, 0));
  Puck note(reminding({"17:00"}, {{"times", 1}, {"period", "week"}, {"atMost", true}}), at(2027, 1, 21, 16, 0));
  wait(note.f, note.a, 1);
  CHECK(note.a.screen() == Screen::Remind);
  note.a.select();  // read, that is all
  CHECK(note.a.screen() == Screen::List && note.a.queued() == 0);
  CHECK(note.a.nextReminder() == at(2027, 1, 22, 16, 0));  // not again after 45 minutes
}

int main(int argc, char** argv) {
  if (argc > 1) root = argv[1];
  int bad = 0;
  for (auto& t : tests()) {
    const int before = failures;
    t.run();
    if (failures == before) continue;
    printf("FAILED  %s\n", t.name);
    bad++;
  }
  printf("firmware core: %zu tests, %d failed\n", tests().size(), bad);
  return bad ? 1 : 0;
}
