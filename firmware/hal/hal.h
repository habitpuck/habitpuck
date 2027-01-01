// What a board has to provide. core/ and ui/ use nothing else.
#pragma once
#include <cstdint>
#include <string>

// Step: an interval timer goes on to its next step.
enum class Signal { Step, Go, Done, Missed, Remind };

// What the board found when it checked itself. The server is told during setup.
struct Capabilities {
  bool sound = false, vibration = false;
  bool light = false;  // lights besides the display
  bool touch = false;
  bool buttons = false;  // or a knob: enough to do everything without touch
  bool motion = false;   // notices being moved
  bool battery = false;
  bool clock = false;  // keeps the time while asleep
  int display = 0;     // diameter in pixels
};

struct Hal {
  virtual ~Hal() = default;
  virtual uint32_t millis() = 0;   // monotonic, wraps
  virtual int64_t unixTime() = 0;  // UTC seconds, 0 if the clock is not set
  virtual std::string uuid() = 0;
  virtual std::string load() = 0;                   // last saved state, empty if none
  virtual void save(const std::string& state) = 0;  // must be durable on return
  virtual Capabilities capabilities() = 0;
  // Called for every event. Sound and vibration only as far as the user wants them and the board
  // has them. A board with lights always takes part, that is the visual side of a signal.
  virtual void signal(Signal s, bool sound, bool vibration) = 0;
  virtual int batteryPercent() = 0;  // -1 if unknown
  virtual const char* board() = 0;
  // Sends JSON to the server, with the token as bearer if there is one. The board later calls
  // App::onResponse(status, body), with status 0 if there was no answer. One request at a time.
  virtual void post(const char* path, const std::string& token, const std::string& body) = 0;
};
