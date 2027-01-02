// The puck without its hardware: which habit is open, the course of a habiton, reminders and sync.
//   app.cpp        input and the course of a habiton
//   state.cpp      what is open and what is done
//   reminders.cpp  when to remind
//   sync.cpp       getting to know the server, sync, storage
#pragma once
#include <map>
#include <string>
#include <vector>

#include "../hal/hal.h"
#include "model.h"

// How often a time of the day has been reminded of already.
struct Reminded {
  std::string id;
  int64_t day = 0, at = 0;
  int slot = 0, count = 0;
};
// What an item looks like today: still to do, done, of no concern, something to avoid, or without any target.
enum class Look { Open, Done, Off, Avoid, Free };
struct State {
  Look look = Look::Open;
  int completions = 0;
  int rounds = 0;  // done already, of several that belong together
  int doneToday = 0;
  int nextIn = 0;  // days until it is due again, only with Goal::every
  int since = -1;  // days since the last time, -1 if there was none
  bool due = true, done = false;
  bool open() const { return due && !done; }
};

// Ready: about to start. Ask: the time is up, did you finish?
enum class Screen { Unpaired, Hello, Empty, List, Remind, Ready, Run, Ask, Count, Result, Sleep };
constexpr int PER_PAGE = 6;  // around the display, so that a finger finds every one of them

class App {
 public:
  explicit App(Hal& hal);

  // Input. Buttons and knobs move a focus with next() and prev(), a finger picks directly.
  void next();
  void prev();
  void select();               // whatever is in focus: open, start, stop, confirm
  void pick(int place);        // in items()
  void page(int by);           // with more items than fit
  void back();                 // do not start after all, or call it off
  void again();                // the same habit once more
  void answer(bool finished);  // to "Did you finish?"
  void adjust(int steps);      // the number that was counted
  void undo();
  void motion();           // the puck was moved, or the user let go of it
  void setPerPage(int n);  // for trying out what a finger can hit
  void wake();
  void tick();
  void onResponse(int status, const std::string& body);

  // For the UI
  Screen screen() const { return screen_; }
  const Config& config() const { return cfg_; }
  std::vector<int> items() const;  // the habits in the order of the screen, as an index into config().habits
  int cursor() const { return cursor_; }
  int perPage() const { return perPage_; }
  int pageStart() const { return cursor_ / perPage_ * perPage_; }
  bool counter() const;                    // a single habit that is only ever tapped
  bool focused() const { return focus_; }  // buttons are in use, so show where they are
  float timeToDecide() const;              // from 1 to 0, then the puck goes on by itself
  bool saysYes() const { return yes_; }    // the answer that select() would give
  const Habit* habit() const { return active_ < 0 ? nullptr : &cfg_.habits[size_t(active_)]; }
  State state(const Habit& h) const;
  State stateAt(int habit) const { return state(cfg_.habits[size_t(habit)]); }
  const std::string& code() const { return code_; }  // to tell new pucks apart
  int alsoOpen() const { return alsoOpen_; }         // further habits in the same reminder
  int64_t nextReminder() const;                      // UTC, 0 if none. A sleeping board sets its alarm to this
  uint32_t elapsedMs() const;
  Phase phase() const { return habit()->interval.at(elapsedMs()); }
  int count() const { return count_; }
  const Round& last() const { return last_; }
  bool canUndo() const { return undoUntil_ != 0; }
  int clock() const;  // minutes since midnight, -1 while nobody has set the clock
  bool offline() const { return offline_; }
  size_t queued() const { return queue_.size(); }
  unsigned version() const { return version_; }  // changes whenever the screen has to be rebuilt

 private:
  void show(Screen s);
  void home();
  bool busy() const;
  bool resume();
  int firstOpen() const;
  void begin(int habit);
  void start();
  void stop(bool byMotion = false);
  void timeUp();
  void decide();
  bool undecided() const;
  void finish(int value, bool byMotion = false);
  void cancel();
  Round roundOf(int value) const;
  Habiton with(const Round& r) const;
  void store(const Habiton& h, const Round& r, bool byMotion = false);
  bool expire();
  void signal(Signal s, Signals wanted);

  Date today() const;
  std::map<int64_t, int> queuedDays(const Habit& h) const;
  int roundsOf(const std::string& id) const;

  struct Slot {
    int64_t at = 0;
    int index = 0;
  };
  Slot reminderAt(const Habit& h) const;
  int64_t utcOf(int64_t day, int minutes) const;
  bool remind();
  bool remindAgain(const std::string& id);

  std::string device(bool setup) const;
  void announce();
  void onAnnounced(int status, const std::string& body);
  void onSynced(int status, const std::string& body);
  void onRemoved();
  std::string syncBody() const;
  void requestSync();
  void persist();
  void restore();

  Hal& hal_;
  Config cfg_;
  std::vector<Progress> progress_;
  std::vector<Habiton> queue_;
  std::vector<Habiton> open_, before_;  // rounds are missing, and the same before the last round, for undo
  std::vector<Habiton> unanswered_;     // at most one, waits for "Did you finish?"
  std::vector<Reminded> reminded_;
  std::string token_, announceId_, code_;
  std::string unseen_;  // the habit of a reminder that nobody has reacted to yet
  std::string told_;    // the firmware with which the server was told what this puck can do
  Round last_;
  std::string lastId_;  // the habiton it belongs to
  Screen screen_ = Screen::Unpaired;
  int perPage_ = PER_PAGE, cursor_ = 0, active_ = -1, count_ = 0, alsoOpen_ = 0;
  uint32_t started_ = 0, idle_ = 0, undoUntil_ = 0, requested_ = 0, helloUntil_ = 0, checked_ = 0, moved_ = 0;
  int64_t shownDay_ = 0, startedAt_ = 0;
  int phase_ = 0;
  bool focus_ = false, yes_ = true;
  enum class Waiting { No, Sync, Announce } waiting_ = Waiting::No;
  bool offline_ = false, syncAgain_ = false;
  unsigned version_ = 1;
};
