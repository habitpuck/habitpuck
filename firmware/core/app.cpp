#include "app.h"

#include <algorithm>

namespace {
constexpr uint32_t DECIDE_MS = 7000;  // a question without an answer gets the usual one
constexpr uint32_t UNDO_MS = 5000, SLEEP_MS = 30000, TIMEOUT_MS = 15000, ANNOUNCE_MS = 2000, NEW_SLEEP_MS = 600000;
constexpr int BY_MISTAKE_S = 3;         // stopped before that: nobody meant to start
constexpr uint32_t PUT_AWAY_MS = 5000;  // time to put the puck away before motion means anything
constexpr uint32_t SWING_MS = 3000;     // a door that opens and closes moves the puck more than once
}  // namespace

App::App(Hal& hal) : hal_(hal) {
  restore();
  wake();
}

void App::show(Screen s) {
  screen_ = s;
  idle_ = hal_.millis();
  version_++;
}

bool App::busy() const {
  return screen_ == Screen::Ready || screen_ == Screen::Run || screen_ == Screen::Ask || screen_ == Screen::Count ||
         screen_ == Screen::Result;
}

int App::firstOpen() const {
  const auto all = items();
  for (int i = 0; i < int(all.size()); i++)
    if (stateAt(all[size_t(i)]).look == Look::Open) return i;
  return 0;
}

// The time was up, but the puck was switched off before anybody said whether it worked out. So it asks again.
bool App::resume() {
  if (unanswered_.empty()) return false;
  for (int i = 0; i < int(cfg_.habits.size()); i++) {
    if (cfg_.habits[size_t(i)].id != unanswered_[0].habitId) continue;
    active_ = i;
    yes_ = true;
    show(Screen::Ask);
    return true;
  }
  // The habit is gone from this puck. The time has passed all the same.
  queue_.push_back(unanswered_[0]);
  unanswered_.clear();
  persist();
  return false;
}

void App::home() {
  active_ = -1;
  unseen_.clear();
  if (token_.empty()) return show(Screen::Unpaired);
  if (!cfg_.revision) return show(Screen::Hello);
  if (resume()) return;
  if (cfg_.habits.empty()) return show(Screen::Empty);
  const auto all = items();
  if (cursor_ >= int(all.size())) cursor_ = 0;
  focus_ = false;
  if (screen_ == Screen::Result && last_.counts()) {
    const int next = firstOpen();
    bool here = false;
    for (int i = pageStart(); i < std::min(int(all.size()), pageStart() + perPage_); i++)
      here |= stateAt(all[size_t(i)]).look == Look::Open;
    if (!here) cursor_ = next;
    // "Always after ..." another habit: once that one is done, this one is next.
    for (int i = 0; i < int(all.size()); i++) {
      const Habit& h = cfg_.habits[size_t(all[size_t(i)])];
      if (h.trigger.type != Cue::After || h.trigger.habitId != last_.habitId || state(h).look != Look::Open) continue;
      cursor_ = i;
      focus_ = true;
    }
  }
  show(Screen::List);
}

void App::wake() {
  // Whatever happens elsewhere, nobody loses a running set or misses a reminder.
  if (busy() || screen_ == Screen::Remind) return requestSync();
  const std::string called = unseen_;
  shownDay_ = dayNumber(today());
  cursor_ = firstOpen();
  home();
  remindAgain(called);
  if (token_.empty())
    announce();
  else
    requestSync();
}

// --- input ---------------------------------------------------------------------

void App::next() {
  if (screen_ == Screen::Sleep) return wake();
  if (screen_ == Screen::Count) return adjust(1);
  if (screen_ == Screen::Ask) {
    yes_ = !yes_;
    return show(screen_);
  }
  if (screen_ != Screen::List) return;
  if (focus_)
    cursor_ = (cursor_ + 1) % int(items().size());
  else
    cursor_ = std::max(pageStart(), firstOpen());
  focus_ = true;
  show(screen_);
}
void App::prev() {
  if (screen_ != Screen::List || !focus_) return screen_ == Screen::Count ? adjust(-1) : next();
  const int n = int(items().size());
  cursor_ = (cursor_ + n - 1) % n;
  show(screen_);
}
void App::page(int by) {
  if (screen_ != Screen::List) return;
  const int pages = (int(items().size()) + perPage_ - 1) / perPage_;
  if (pages < 2) return;
  cursor_ = (cursor_ / perPage_ + by + pages) % pages * perPage_;
  focus_ = false;
  show(screen_);
}

void App::setPerPage(int n) {
  perPage_ = n;
  version_++;
}

void App::pick(int place) {
  const auto all = items();
  if (screen_ != Screen::List || place < 0 || place >= int(all.size())) return;
  cursor_ = place;
  begin(all[size_t(place)]);
}

void App::select() {
  switch (screen_) {
    case Screen::Sleep: return wake();
    // Without a focus there is nothing to start yet, unless there is only one.
    case Screen::List: return focus_ || items().size() == 1 ? pick(cursor_) : next();
    case Screen::Ready: return start();
    case Screen::Run: return stop("user");
    case Screen::Ask: return answer(yes_);
    case Screen::Count: return finish(count_, "user");
    case Screen::Result: return home();
    // For something to avoid it was only a note.
    case Screen::Remind: return habit()->goal.atMost ? home() : begin(active_);
    case Screen::Unpaired: return announce();
    default: requestSync();
  }
}

// Whatever takes time waits for "Go!". So does what is done already, a tap on it may be a mistake.
void App::begin(int habit) {
  active_ = habit;
  unseen_.clear();
  if (counter()) return finish(1, "user");
  const Habit& h = cfg_.habits[size_t(habit)];
  const Look look = state(h).look;
  if (h.timed() || look == Look::Done || look == Look::Avoid) return show(Screen::Ready);
  start();
}
// With only one thing to tick off, again and again, the puck is a counter: a tap is all it takes.
bool App::counter() const {
  if (cfg_.habits.size() != 1) return false;
  const Habit& h = cfg_.habits[0];
  return h.once() && h.sets == 1 && (h.goal.atMost || h.goal.times != 1);
}
void App::again() {
  if (habit()) begin(active_);
}

void App::start() {
  const Habit& h = *habit();
  if (h.once()) return finish(1, "user");
  if (h.mode == Mode::Count) {
    count_ = h.target ? h.target : 1;
    return show(Screen::Count);
  }
  started_ = hal_.millis();
  phase_ = 0;
  signal(Signal::Go, {});
  show(Screen::Run);
}

void App::stop(const char* by) {
  const int seconds = int(elapsedMs() / 1000);
  if (seconds < BY_MISTAKE_S) return home();
  finish(seconds, by);
}

void App::back() {
  if (screen_ == Screen::Ready || screen_ == Screen::Count || screen_ == Screen::Result || screen_ == Screen::Remind) home();
}

// From 20 pages to 19, but from 1000 words to 950. Without a target the steps grow with the number.
void App::adjust(int steps) {
  if (screen_ != Screen::Count) return;
  const int target = habit()->target;
  int size = 1;
  for (int s : {5, 10, 50, 100, 500, 1000, 5000})
    if (s <= (target ? target / 20 : count_ / 10)) size = s;
  count_ = std::max(target ? size : 1, std::min(99999, count_ + steps * size));
  idle_ = hal_.millis();
  version_++;
}

void App::undo() {
  if (!undoUntil_ || (screen_ != Screen::Result && !(screen_ == Screen::List && counter()))) return;
  queue_.erase(std::remove_if(queue_.begin(), queue_.end(), [&](const Session& s) { return s.id == last_.id; }), queue_.end());
  undoUntil_ = 0;
  persist();
  home();
  if (!queue_.empty()) requestSync();  // earlier ones have waited for this
}

void App::motion() {
  if (screen_ == Screen::Run && habit()->stopOnMotion && elapsedMs() >= PUT_AWAY_MS) return stop("motion");
  if (busy() || !cfg_.revision) return;
  for (int i = 0; i < int(cfg_.habits.size()); i++) {
    if (cfg_.habits[size_t(i)].mode != Mode::Motion) continue;
    const uint32_t now = hal_.millis();
    if (moved_ && now - moved_ < SWING_MS) return;
    moved_ = now ? now : 1;
    active_ = i;
    return finish(1, "motion");
  }
  if (screen_ == Screen::Sleep) wake();
}

uint32_t App::elapsedMs() const { return hal_.millis() - started_; }

// Stored before anything else, so an empty battery cannot lose the set.
void App::store(const Session& s) {
  last_ = s;
  queue_.push_back(s);
  persist();
  undoUntil_ = hal_.millis() + UNDO_MS;
  if (!undoUntil_) undoUntil_ = 1;
  // Something to avoid is no reason to celebrate. Whoever ends a set by hand is looking at the puck already.
  if (!habit()->goal.atMost) signal(s.counts() ? Signal::Done : Signal::Missed, s.endedBy == "motion" ? habit()->end : Signals{});
  if (!counter()) return show(Screen::Result);
  active_ = -1;
  show(Screen::List);
}
void App::finish(int value, const char* endedBy) { store(sessionOf(value, endedBy)); }
Session App::sessionOf(int value, const char* endedBy) const {
  const Habit& h = *habit();
  Session s;
  s.id = hal_.uuid();
  s.habitId = h.id;
  s.endedBy = endedBy;
  s.finishedAt = hal_.unixTime();
  s.value = value;
  s.target = h.goalOfSet();
  s.mode = h.mode;
  s.unit = h.unit;
  return s;
}

void App::timeUp() {
  unanswered_ = {sessionOf(habit()->goalOfSet(), "target")};
  persist();
  signal(Signal::Done, habit()->end);
  yes_ = true;
  show(Screen::Ask);
}
void App::answer(bool finished) {
  if (screen_ != Screen::Ask || unanswered_.empty()) return;
  Session s = unanswered_[0];
  unanswered_.clear();
  s.finished = finished;
  store(s);
}

// The user says what they want, the puck knows what it is capable of.
void App::signal(Signal s, Signals wanted) {
  const Capabilities can = hal_.capabilities();
  hal_.signal(s, wanted.sound && can.sound, wanted.vibration && can.vibration);
}

// What happens if nobody touches the puck. Whatever has been done counts, whatever has not been started does not.
void App::decide() {
  switch (screen_) {
    case Screen::Ask: return answer(yes_);
    case Screen::Count: return finish(count_, "user");
    default: return home();
  }
}
bool App::undecided() const {
  return screen_ == Screen::Ready || screen_ == Screen::Ask || screen_ == Screen::Count || screen_ == Screen::Result;
}
float App::timeToDecide() const {
  const uint32_t passed = hal_.millis() - idle_;
  return passed >= DECIDE_MS ? 0.f : 1.f - float(passed) / float(DECIDE_MS);
}

void App::tick() {
  const uint32_t now = hal_.millis();
  if (undoUntil_ && int32_t(now - undoUntil_) >= 0) {
    undoUntil_ = 0;
    version_++;
    requestSync();
    if (screen_ == Screen::Result && last_.counts()) home();  // all is said, back to what is next
  }
  if (waiting_ != Waiting::No && now - requested_ > TIMEOUT_MS) onResponse(0, "");
  if (screen_ == Screen::Unpaired) {
    if (waiting_ == Waiting::No && now - requested_ > ANNOUNCE_MS) announce();
    if (now - idle_ > NEW_SLEEP_MS) show(Screen::Sleep);
    return;
  }
  if (screen_ == Screen::Hello) {
    if (int32_t(now - helloUntil_) >= 0 && cfg_.revision)
      home();
    else if (now - idle_ > SLEEP_MS)
      show(Screen::Sleep);
    return;
  }
  if (screen_ == Screen::Run) {
    const Habit& h = *habit();
    if (h.mode == Mode::Stopwatch) return;
    if (elapsedMs() >= uint32_t(h.goalOfSet()) * 1000) return timeUp();
    if (h.mode == Mode::Interval && phase().number != phase_) {
      phase_ = phase().number;
      signal(Signal::Step, h.end);
    }
    return;
  }
  if (undecided() && now - idle_ >= DECIDE_MS) return decide();
  const bool free = screen_ == Screen::List || screen_ == Screen::Empty || screen_ == Screen::Remind || screen_ == Screen::Sleep;
  if (free && now - checked_ >= 1000) {
    checked_ = now;
    if (remind()) return;
  }
  if (screen_ != Screen::Sleep && now - idle_ > SLEEP_MS) return show(Screen::Sleep);
  if (screen_ == Screen::List && dayNumber(today()) != shownDay_) {
    shownDay_ = dayNumber(today());
    show(Screen::List);
  }
}
