// When to remind. The core works it out from the stored habits, so it needs neither Wi-Fi nor server.
#include <algorithm>

#include "app.h"

namespace {
constexpr int64_t AGAIN_S = 45 * 60;
constexpr int MAX_PER_TIME = 3;
}  // namespace

int64_t App::utcOf(int64_t day, int minutes) const {
  const int64_t local = day * 86400 + minutes * 60;
  return local - utcOffset(local - utcOffset(local, cfg_.tz), cfg_.tz);
}

App::Slot App::reminderAt(const Habit& h) const {
  const int64_t now = hal_.unixTime(), day = dayNumber(today());
  const auto& times = h.reminder.times;
  if (times.empty() || now < 1700000000) return {};  // no reminder, or the clock is not set yet
  const State st = state(h);
  // Something to avoid is never open, so it is a note and comes once. Without a target, once a day is enough.
  const bool note = h.goal.atMost;
  const int most = note ? 1 : MAX_PER_TIME;
  if (note || st.look == Look::Free || st.open()) {
    for (int i = 0; i < int(times.size()); i++) {
      if (!note && st.doneToday > i) continue;  // the first time of the day is settled by the first completion, and so on
      int64_t at = utcOf(day, times[size_t(i)]);
      int64_t end = at + MAX_PER_TIME * AGAIN_S;
      if (i + 1 < int(times.size())) end = std::min(end, utcOf(day, times[size_t(i) + 1]));
      int count = 0;
      for (auto& r : reminded_) {
        if (r.id != h.id || r.day != day || r.slot != i) continue;
        count = r.count;
        at = r.at + AGAIN_S;
      }
      if (count < most && std::max(at, now) < end) return {at, i};
    }
  }
  // A new day opens it again, at the latest next week. Every few days it may take longer.
  if (h.goal.every) return {utcOf(day + std::max(1, st.nextIn), times[0]), 0};
  for (int i = 1; i <= 7; i++)
    if (h.goal.on(civilFromDays(day + i))) return {utcOf(day + i, times[0]), 0};
  return {};
}

int64_t App::nextReminder() const {
  int64_t next = 0;
  for (auto& h : cfg_.habits)
    if (const int64_t at = reminderAt(h).at) next = next ? std::min(next, at) : at;
  return next;
}

// Several habits at the same time make one reminder.
bool App::remind() {
  const int64_t now = hal_.unixTime(), day = dayNumber(today());
  int first = -1, more = 0;
  Signals wanted;
  for (int i = 0; i < int(cfg_.habits.size()); i++) {
    const Habit& h = cfg_.habits[size_t(i)];
    if (!unanswered_.empty() && unanswered_[0].habitId == h.id) continue;  // it has just been done, probably
    const Slot slot = reminderAt(h);
    if (!slot.at || slot.at > now) continue;
    reminded_.erase(std::remove_if(reminded_.begin(), reminded_.end(), [&](const Reminded& r) { return r.day != day; }), reminded_.end());
    auto r = std::find_if(reminded_.begin(), reminded_.end(), [&](const Reminded& x) { return x.id == h.id && x.slot == slot.index; });
    if (r == reminded_.end()) r = reminded_.insert(r, {h.id, day, now, slot.index, 0});
    r->at = now;
    r->count++;
    if (first < 0)
      first = i;
    else
      more++;
    wanted.sound |= h.reminder.signals.sound;
    wanted.vibration |= h.reminder.signals.vibration;
  }
  if (first < 0) return false;
  persist();
  active_ = first;
  unseen_ = cfg_.habits[size_t(first)].id;
  alsoOpen_ = more;
  signal(Signal::Remind, wanted);
  show(Screen::Remind);
  return true;
}

// The display went dark before anybody came, or something was changed in the browser meanwhile.
bool App::remindAgain(const std::string& id) {
  if (id.empty() || screen_ != Screen::List) return false;
  for (int i = 0; i < int(cfg_.habits.size()); i++) {
    const Look look = stateAt(i).look;
    if (cfg_.habits[size_t(i)].id != id || look == Look::Done || look == Look::Off) continue;
    active_ = i;
    unseen_ = id;
    show(Screen::Remind);
    return true;
  }
  return false;
}
