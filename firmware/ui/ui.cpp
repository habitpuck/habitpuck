#include "ui.h"

#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <initializer_list>
#include <string>
#include <vector>

#include "generated/assets.h"
#include "generated/strings.h"

namespace {
App* app;
int D;
lv_obj_t *root, *rim;
unsigned seen = 0;

// What is drawn directly: the rim, which shows progress on every screen, and the wheel with the habits.
struct Segment {
  uint32_t color = 0;
  Look look = Look::Open;
  float done = 0;  // share of its goal
};
struct Rim {
  enum { Parts, Smile, Ticks, Wheel } kind = Parts;
  uint32_t color = 0;
  int parts = 1;
  float filled = 0;
  std::vector<Segment> wheel;
  float start = 270;  // angle where the first segment begins, 270 is the top
  float smile = 0;    // of the face in the middle
  int focus = -1, pressed = -1;
  bool face = false;
} rimState;
// Radii of the wheel: a band for progress, the habits, and the middle.
constexpr int BAND = 20, OUTER = 208, INNER = 82, MIDDLE = 74;

constexpr uint32_t QUIET = 0x9AA6B8;
int px(int of466) { return of466 * D / 466; }
lv_color_t col(uint32_t c) { return lv_color_hex(c); }

// Drawing around the middle of the display. Angles in degrees, clockwise from the right.
struct Pen {
  lv_draw_ctx_t* ctx;
  lv_point_t c;
  void arc(float from, float length, int radius, int width, uint32_t color, bool round = false) const {
    if (length < 0.5f) return;
    lv_draw_arc_dsc_t d;
    lv_draw_arc_dsc_init(&d);
    d.width = lv_coord_t(px(width));
    d.color = col(color);
    d.rounded = round;
    if (length >= 359.5f) return lv_draw_arc(ctx, &d, &c, uint16_t(px(radius)), 0, 360);
    const int a = int(from + 0.5f) % 360, b = int(from + length + 0.5f) % 360;
    if (a != b) lv_draw_arc(ctx, &d, &c, uint16_t(px(radius)), uint16_t(a), uint16_t(b));
  }
  lv_point_t at(float angle, int radius) const {
    const float a = angle * 3.14159265f / 180;
    return {lv_coord_t(float(c.x) + std::cos(a) * float(px(radius)) + 0.5f),
            lv_coord_t(float(c.y) + std::sin(a) * float(px(radius)) + 0.5f)};
  }
  // `aside` moves it parallel, clockwise if positive.
  void ray(float angle, int from, int to, int width, uint32_t color, bool round = false, int aside = 0) const {
    lv_draw_line_dsc_t d;
    lv_draw_line_dsc_init(&d);
    d.width = lv_coord_t(px(width));
    d.color = col(color);
    d.round_start = d.round_end = round;
    lv_point_t a = at(angle, from), b = at(angle, to);
    const lv_point_t shift = at(angle + 90, aside);
    for (lv_point_t* p : {&a, &b}) {
      p->x = lv_coord_t(p->x + shift.x - c.x);
      p->y = lv_coord_t(p->y + shift.y - c.y);
    }
    lv_draw_line(ctx, &d, &a, &b);
  }
};
uint32_t mix(uint32_t a, uint32_t b, int percentOfB) {
  uint32_t r = 0;
  for (int shift : {0, 8, 16}) {
    const int x = int(a >> shift & 255), y = int(b >> shift & 255);
    r |= uint32_t(x + (y - x) * percentOfB / 100) << shift;
  }
  return r;
}

// Two eyes and a smile that grows with the day. Without progress there is no smile yet, but never a sad face.
void drawFace(const Pen& pen, float smile) {
  for (int side : {-1, 1}) {
    Pen eye = pen;
    eye.c.x = lv_coord_t(pen.c.x + px(23) * side);
    eye.c.y = lv_coord_t(pen.c.y - px(14));
    if (smile > 0.99f) {
      eye.c.y = lv_coord_t(eye.c.y + px(6));
      eye.arc(200, 140, 15, 8, COLOR_CHALK, true);
    } else {
      eye.arc(0, 360, 13, 13, COLOR_CHALK);
    }
  }
  Pen mouth = pen;
  mouth.c.y = lv_coord_t(pen.c.y - px(8));
  if (smile > 0) mouth.arc(90 - 18 - 47 * smile, 36 + 94 * smile, 50, 10, COLOR_CHALK, true);
}

void drawWheel(const Pen& pen) {
  const int n = int(rimState.wheel.size());
  const float step = 360.f / float(n);
  auto from = [&](int i) { return std::fmod(rimState.start + float(i) * step, 360.f); };
  for (int i = 0; i < n; i++) {
    const Segment& s = rimState.wheel[size_t(i)];
    pen.arc(from(i), step, 233, BAND, COLOR_GROOVE);
    pen.arc(from(i), step * std::min(1.f, s.done), 233, BAND, s.color);
    const uint32_t body = s.look == Look::Open || s.look == Look::Free ? s.color : uint32_t(COLOR_INK);
    pen.arc(from(i), step, OUTER, OUTER - INNER, i == rimState.pressed ? mix(body, COLOR_CHALK, 25) : body);
  }
  if (rimState.focus >= 0) {
    pen.arc(from(rimState.focus), step, OUTER, 8, COLOR_CHALK);
    pen.arc(from(rimState.focus), step, INNER + 8, 8, COLOR_CHALK);
    for (int side : {0, 1}) pen.ray(from(rimState.focus) + float(side) * step, INNER, OUTER - 2, 8, COLOR_CHALK, false, side ? -8 : 8);
  }
  for (int i = 0; i < n; i++) pen.ray(from(i), INNER - 6, 236, 8, COLOR_BLACK);
  if (rimState.face) drawFace(pen, rimState.smile);
}

// Sixty strokes like on a watch. They go out one by one, the last ones at the top left first.
void drawTicks(const Pen& pen) {
  const int n = rimState.parts, lit = int(rimState.filled + 0.999f);
  for (int i = 0; i < n; i++)
    pen.ray(270 + float(i) * 360.f / float(n), 200, 224, 9, i < lit ? rimState.color : uint32_t(COLOR_GROOVE), true);
}

void drawRim(lv_event_t* e) {
  lv_area_t a;
  lv_obj_get_coords(rim, &a);
  const Pen pen = {lv_event_get_draw_ctx(e), {lv_coord_t(a.x1 + D / 2), lv_coord_t(a.y1 + D / 2)}};
  if (rimState.kind == Rim::Wheel) return drawWheel(pen);
  if (rimState.kind == Rim::Ticks) return drawTicks(pen);
  if (rimState.kind == Rim::Smile) {
    pen.arc(0, 360, 233, 34, COLOR_GROOVE);
    return pen.arc(18, 144, 233, 34, rimState.color, true);
  }
  const int parts = std::max(1, rimState.parts);
  const float step = 360.f / float(parts), gap = parts > 1 ? 5.f : 0.f;
  for (int i = 0; i < parts; i++) {
    const float from = 270 + float(i) * step + gap / 2, length = step - gap;
    pen.arc(from, length, 233, 34, COLOR_GROOVE);
    pen.arc(from, length * std::max(0.f, std::min(1.f, rimState.filled - float(i))), 233, 34, rimState.color);
  }
}
void setRim(uint32_t color, int parts, float filled) {
  rimState = {};
  rimState.color = color;
  rimState.parts = parts;
  rimState.filled = filled;
  lv_obj_invalidate(rim);
}
// What is left of a time. A few steps are easier to tell apart as pieces, many as strokes.
void setTicks(uint32_t color, float left, int seconds) {
  const int parts = std::min(60, std::max(1, seconds));
  const float filled = left * float(parts);
  const auto kind = parts < 12 ? Rim::Parts : Rim::Ticks;
  if (rimState.kind == kind && kind == Rim::Ticks && rimState.color == color && rimState.parts == parts &&
      int(rimState.filled + 0.999f) == int(filled + 0.999f))
    return;  // nothing to draw until the next stroke goes out
  setRim(color, parts, filled);
  rimState.kind = kind;
}

lv_obj_t* disc(lv_obj_t* parent, int size, uint32_t color, int x, int y) {
  lv_obj_t* o = lv_obj_create(parent);
  lv_obj_remove_style_all(o);
  lv_obj_set_size(o, lv_coord_t(size), lv_coord_t(size));
  lv_obj_set_style_radius(o, LV_RADIUS_CIRCLE, 0);
  lv_obj_set_style_bg_color(o, col(color), 0);
  lv_obj_set_style_bg_opa(o, LV_OPA_COVER, 0);
  lv_obj_clear_flag(o, lv_obj_flag_t(LV_OBJ_FLAG_SCROLLABLE | LV_OBJ_FLAG_CLICKABLE));
  lv_obj_align(o, LV_ALIGN_CENTER, lv_coord_t(x), lv_coord_t(y));
  return o;
}
lv_obj_t* icon(lv_obj_t* parent, const lv_img_dsc_t* img, uint32_t color, int x = 0, int y = 0) {
  lv_obj_t* o = lv_img_create(parent);
  lv_img_set_src(o, img);
  lv_obj_set_style_img_recolor(o, col(color), 0);
  lv_obj_set_style_img_recolor_opa(o, LV_OPA_COVER, 0);
  // LVGL cannot zoom alpha images. Other display sizes need icons generated for them, like the fonts.
  lv_obj_align(o, LV_ALIGN_CENTER, lv_coord_t(x), lv_coord_t(y));
  return o;
}
lv_obj_t* text(lv_obj_t* parent, const std::string& s, const lv_font_t* font, uint32_t color, int y, int width = 330) {
  lv_obj_t* o = lv_label_create(parent);
  lv_label_set_long_mode(o, LV_LABEL_LONG_WRAP);
  lv_obj_set_width(o, lv_coord_t(px(width)));
  lv_obj_set_style_text_align(o, LV_TEXT_ALIGN_CENTER, 0);
  lv_obj_set_style_text_font(o, font, 0);
  lv_obj_set_style_text_color(o, col(color), 0);
  lv_label_set_text(o, s.c_str());
  lv_obj_align(o, LV_ALIGN_CENTER, 0, lv_coord_t(px(y)));
  return o;
}

// The text in the user's language, with its placeholders filled in.
struct Fill {
  const char* name;
  std::string value;
};
std::string tr(T id, std::initializer_list<Fill> values = {}) {
  int l = 0;
  for (int i = 0; i < LANGUAGES; i++)
    if (app->config().language == LANGUAGE[i]) l = i;
  std::string s = STRINGS[l][int(id)];
  for (auto& v : values) {
    const std::string hole = std::string("{") + v.name + "}";
    const size_t at = s.find(hole);
    if (at != std::string::npos) s.replace(at, hole.size(), v.value);
  }
  return s;
}

using Action = void (*)();
lv_obj_t* button(int size, uint32_t bg, const lv_img_dsc_t* img, uint32_t fg, int x, int y, Action act, bool repeat = false) {
  lv_obj_t* b = disc(root, px(size), bg, px(x), px(y));
  lv_obj_add_flag(b, LV_OBJ_FLAG_CLICKABLE);
  lv_obj_set_ext_click_area(b, lv_coord_t(px(10)));
  lv_obj_set_style_transform_zoom(b, 236, LV_STATE_PRESSED);
  lv_obj_set_style_transform_pivot_x(b, lv_coord_t(px(size) / 2), 0);
  lv_obj_set_style_transform_pivot_y(b, lv_coord_t(px(size) / 2), 0);
  if (img) icon(b, img, fg);
  lv_obj_add_event_cb(
      b, [](lv_event_t* e) { reinterpret_cast<Action>(lv_event_get_user_data(e))(); },
      repeat ? LV_EVENT_LONG_PRESSED_REPEAT : LV_EVENT_SHORT_CLICKED, reinterpret_cast<void*>(act));
  if (repeat)
    lv_obj_add_event_cb(
        b, [](lv_event_t* e) { reinterpret_cast<Action>(lv_event_get_user_data(e))(); }, LV_EVENT_SHORT_CLICKED,
        reinterpret_cast<void*>(act));
  return b;
}

lv_obj_t* wordButton(int size, uint32_t bg, const std::string& word, const lv_font_t* font, uint32_t fg, int x, int y, Action act) {
  lv_obj_t* b = button(size, bg, nullptr, fg, x, y, act);
  lv_obj_t* l = text(b, word, font, fg, 0, size);
  lv_obj_align(l, LV_ALIGN_CENTER, 0, 0);
  return b;
}

// Icon as a combination: the kind on a disc, the mode as a badge.
void habitIcon(const Habit& h, int size, int x, int y) {
  const int k = h.kind;
  lv_obj_t* p = disc(root, px(size), KIND_COLOR[k], px(x), px(y));
  icon(p, KIND_ICON[k], KIND_ON[k]);
  const int off = size * 36 / 100;
  lv_obj_t* b = disc(root, px(66), COLOR_BLACK, px(x + off), px(y + off));
  icon(disc(b, px(54), COLOR_INK, 0, 0), h.goal.atMost ? &icon_avoid : MODE_ICON[int(h.mode)], COLOR_CHALK);
}

std::string clock(int s, int target) {
  if (target < 100 && s < 100) return std::to_string(s) + "s";
  const std::string r = std::to_string(s % 60);
  return std::to_string(s / 60) + ":" + (r.size() < 2 ? "0" : "") + r;
}
std::string duration(int s) {
  if (s < 120) return tr(T::amount_seconds, {{"n", std::to_string(s)}});
  return tr(T::amount_minutes, {{"n", s % 60 ? clock(s, s) : std::to_string(s / 60)}});
}
std::string amount(const Habit& h, int v) {
  if (h.once()) return "";
  if (h.mode != Mode::Count) return duration(v);
  return h.unit.empty() ? tr(T::amount_times, {{"n", std::to_string(v)}}) : std::to_string(v) + " " + h.unit;
}
// "3 rounds of 25 min". The steps themselves would not fit.
std::string plan(const Interval& i) {
  int round = 0;
  for (auto& s : i.steps) round += i.seconds(s);
  return i.rounds == 1 ? duration(i.total()) : tr(T::amount_rounds, {{"sets", std::to_string(i.rounds)}, {"amount", duration(round)}});
}
std::string describe(const Habit& h, int setsToday) {
  if (setsToday) return tr(T::puck_round, {{"n", std::to_string(setsToday + 1)}, {"sets", std::to_string(h.sets)}});
  const std::string sets = std::to_string(h.sets);
  if (h.mode == Mode::Interval) return plan(h.interval);
  if (h.mode == Mode::Stopwatch) return tr(T::mode_stopwatch);
  if (h.mode == Mode::Motion) return tr(T::mode_motion);
  if (h.mode == Mode::Check) return h.sets > 1 ? tr(T::amount_times, {{"n", sets}}) : tr(T::mode_check);
  if (!h.target) return h.unit;
  return h.sets == 1 ? amount(h, h.target) : tr(T::amount_rounds, {{"sets", sets}, {"amount", amount(h, h.target)}});
}
std::string stepName(const Step& s) {
  if (!s.name.empty()) return s.name;
  constexpr T names[] = {T::step_work, T::step_rest, T::step_in, T::step_hold, T::step_out};
  return tr(names[int(s.type)]);
}
// "Not for 12 days", and how much of the limit is used up.
std::string sinceLast(const State& s) {
  if (s.since < 0) return tr(T::puck_avoid_never);
  if (s.since < 2) return tr(s.since ? T::puck_avoid_yesterday : T::puck_avoid_today);
  return tr(T::puck_avoid_since, {{"n", std::to_string(s.since)}});
}
std::string limit(const Goal& g, const State& s) {
  if (!g.times) return "";
  return tr(g.period == 'w'   ? T::puck_avoid_week
            : g.period == 'm' ? T::puck_avoid_month
                              : T::puck_avoid_day,
            {{"n", std::to_string(s.completions)}});
}
std::string standing(const Goal& g, const State& s) {
  if (g.atMost) return sinceLast(s);
  const std::string n = std::to_string(s.completions);
  if (!g.times) return s.completions ? tr(T::puck_standing_noGoal, {{"n", n}}) : "";
  if (g.every && s.done && !s.doneToday)
    return s.nextIn == 1 ? tr(T::puck_standing_tomorrow) : tr(T::puck_standing_later, {{"n", std::to_string(s.nextIn)}});
  if (!s.due && !s.done) return tr(T::puck_standing_off);
  auto pick = [&](T day, T week, T month) { return g.period == 'w' ? week : g.period == 'm' ? month : day; };
  if (s.done || g.times == 1)
    return tr(s.done ? pick(T::puck_standing_day_done, T::puck_standing_week_done, T::puck_standing_month_done)
                     : pick(T::puck_standing_day_open, T::puck_standing_week_open, T::puck_standing_month_open));
  return tr(pick(T::puck_standing_day_part, T::puck_standing_week_part, T::puck_standing_month_part),
            {{"n", n}, {"goal", std::to_string(g.times)}});
}

// What starts the habit, e.g. "after breakfast". Empty if nothing in particular does.
std::string cue(const Trigger& t) {
  switch (t.type) {
    case Cue::None: return "";
    case Cue::Whenever: return tr(T::puck_cue_whenever, {{"what", t.text}});
    case Cue::After: return tr(T::puck_cue_after, {{"what", t.text}});
    case Cue::Before: return tr(T::puck_cue_before, {{"what", t.text}});
  }
  return "";
}

// Digits in cells of equal width, so the time does not wobble.
struct Digits {
  std::vector<lv_obj_t*> cell;
  std::string shown;
  int y = 0;
  uint32_t color = 0;
  bool small = false;
} digits;
void setDigits(const std::string& s) {
  if (s == digits.shown) return;
  // Colon and seconds are narrower, so the cells only stay while they are in the same place.
  auto shape = [](std::string x) {
    for (char& c : x)
      if (c >= '0' && c <= '9') c = '0';
    return x;
  };
  if (shape(s) != shape(digits.shown)) {
    for (auto* c : digits.cell) lv_obj_del(c);
    digits.cell.clear();
    const bool longer = digits.small || s.size() > 4;  // 10:00 and up does not fit the circle in full size
    auto width = [&](char c) { return c == ':' ? (longer ? 34 : 44) : c == 's' ? (longer ? 56 : 74) : longer ? 69 : 90; };
    int total = 0;
    for (char c : s) total += width(c);
    int x = -total / 2;
    for (char c : s) {
      const int cw = width(c);
      lv_obj_t* l = lv_label_create(root);
      lv_obj_set_width(l, lv_coord_t(px(cw + 20)));
      lv_obj_set_style_text_align(l, LV_TEXT_ALIGN_CENTER, 0);
      lv_obj_set_style_text_font(l, longer ? &font_digits_long : &font_digits, 0);
      lv_obj_set_style_text_color(l, col(digits.color), 0);
      lv_obj_align(l, LV_ALIGN_CENTER, lv_coord_t(px(x + cw / 2)), lv_coord_t(px(digits.y)));
      digits.cell.push_back(l);
      x += cw;
    }
  }
  for (size_t i = 0; i < s.size(); i++) lv_label_set_text(digits.cell[i], std::string(1, s[i]).c_str());
  digits.shown = s;
}
void newDigits(const std::string& s, uint32_t color, int y, bool small = false) {
  digits = {};
  digits.small = small;
  digits.color = color;
  digits.y = y;
  setDigits(s);
}

void offlineSign() {
  if (app->offline()) icon(root, &icon_offline, QUIET, 0, px(-174));
}

// --- the wheel ---------------------------------------------------------------------------

// The free stretch inside a segment for something of this height. x and y count from the middle.
struct Span {
  int x = 0, width = 0;
};
Span freeAt(int y, int height, float from, float step) {
  constexpr float EDGE = 9, OUT = OUTER - EDGE, IN = INNER + EDGE, RAD = 3.14159265f / 180;
  float left = -OUT, right = OUT, hole = 0;
  for (float row : {float(y) - float(height) / 2, float(y) + float(height) / 2}) {
    if (std::fabs(row) >= OUT) return {};
    const float reach = std::sqrt(OUT * OUT - row * row);
    left = std::max(left, -reach);
    right = std::min(right, reach);
    if (std::fabs(row) < IN) hole = std::max(hole, std::sqrt(IN * IN - row * row));
    // Both straight edges, each with its normal pointing inwards
    for (int side : {0, 1}) {
      const float a = (from + float(side) * step) * RAD, sign = side ? -1.f : 1.f;
      const float nx = -std::sin(a) * sign, ny = std::cos(a) * sign, need = EDGE - ny * row;
      if (nx > 0.01f)
        left = std::max(left, need / nx);
      else if (nx < -0.01f)
        right = std::min(right, need / nx);
      else if (need > 0)
        return {};
    }
  }
  if (float(y - height / 2) * float(y + height / 2) < 0) hole = IN;
  // The middle of the wheel may cut the stretch in two, the longer half remains.
  if (hole > 0 && left < hole && right > -hole) {
    if (right - hole > -hole - left)
      left = std::max(left, hole);
    else
      right = std::min(right, -hole);
  }
  return right > left ? Span{int((left + right) / 2), int(right - left)} : Span{};
}
int widthOf(const std::string& s, const lv_font_t* font) {
  lv_point_t size;
  lv_txt_get_size(&size, s.c_str(), font, 0, 0, LV_COORD_MAX, LV_TEXT_FLAG_NONE);
  return size.x;
}
// Shortens to what fits, never in the middle of a character.
std::string fit(std::string s, int width, const lv_font_t* font) {
  if (widthOf(s, font) <= width) return s;
  while (!s.empty() && widthOf(s + "\u2026", font) > width) {
    while (!s.empty() && (s.back() & 0xC0) == 0x80) s.pop_back();
    if (!s.empty()) s.pop_back();
  }
  while (!s.empty() && s.back() == ' ') s.pop_back();
  return s + "\u2026";
}

// Where the picture and up to two rows of the name go.
struct Layout {
  std::string rows[2];
  int count = 1, picture = 0, text = 0;  // y of the picture and of the first row
};
constexpr int PICTURE = 48, ROW = 25;

// Tries out where a name has the most room: above or below the picture, in one row or two.
Layout arrange(const std::string& name, float from, float step) {
  const int middle = int(std::sin((from + step / 2) * 3.14159265f / 180) * 147);
  auto room = [&](int y) { return px(freeAt(y, ROW - 6, from, step).width); };
  Layout best;
  best.rows[0] = name;
  best.picture = middle - ROW / 2;
  best.text = best.picture + (PICTURE + ROW) / 2;
  int bestScore = -100000;
  auto consider = [&](Layout l) {
    int missing = 0;
    for (int i = 0; i < l.count; i++) missing += std::max(0, widthOf(l.rows[i], &font_small) - room(l.text + i * ROW));
    const int squeezed = std::max(0, PICTURE - freeAt(l.picture, PICTURE - 16, from, step).width);
    const int center =
        (std::min(l.picture - PICTURE / 2, l.text - ROW / 2) + std::max(l.picture + PICTURE / 2, l.text + l.count * ROW - ROW / 2)) / 2;
    const int score = -missing * 20 - squeezed * 15 - std::abs(center - middle) - (l.count - 1) * 12;
    if (score > bestScore) bestScore = score, best = std::move(l);
  };
  for (int count = 1; count <= 2; count++)
    for (size_t at = count == 1 ? name.size() : name.find_first_of(" -"); at != std::string::npos;
         at = count == 1 ? std::string::npos : name.find_first_of(" -", at + 1)) {
      if (count == 2 && (at == 0 || at + 1 >= name.size())) continue;
      const bool hyphen = count == 2 && name[at] == '-';
      for (int shift = -44; shift <= 44; shift += 4)
        for (bool above : {false, true}) {
          Layout l;
          l.count = count;
          l.rows[0] = name.substr(0, at + (hyphen ? 1 : 0));
          if (count == 2) l.rows[1] = name.substr(at + 1);
          const int half = (PICTURE + count * ROW) / 2;
          l.picture = middle + shift + (above ? half - PICTURE / 2 : PICTURE / 2 - half);
          l.text = middle + shift + (above ? -half : PICTURE - half) + ROW / 2;
          consider(std::move(l));
        }
    }
  return best;
}

// Picture and name of an item, placed where its segment has room. With a sign on the picture, or with a number.
void label(const std::string& name, const lv_img_dsc_t* img, uint32_t color, const lv_img_dsc_t* sign, const std::string& number,
           float from, float step) {
  const Layout l = arrange(name, from, step);
  auto spanOf = [&](int i) {
    return i < l.count ? freeAt(l.text + i * ROW, ROW - 6, from, step) : freeAt(l.picture, PICTURE - 14, from, step);
  };
  // Everything on one axis, as far as the slanted edges allow.
  int left = -OUTER, right = OUTER;
  for (int i = 0; i <= l.count; i++) {
    const Span s = spanOf(i);
    left = std::max(left, s.x - s.width / 2);
    right = std::min(right, s.x + s.width / 2);
  }
  auto place = [&](const Span& s, int width) {
    const int slack = std::max(0, (s.width - width) / 2);
    return std::max(s.x - slack, std::min(s.x + slack, (left + right) / 2));
  };
  const int x = place(spanOf(l.count), PICTURE - 4);
  icon(root, img, color, px(x), px(l.picture));
  if (sign) icon(disc(disc(root, px(44), COLOR_INK, px(x + 22), px(l.picture + 10)), px(36), color, 0, 0), sign, COLOR_INK);
  if (!number.empty()) {
    lv_obj_t* o = text(disc(root, px(40), COLOR_INK, px(x + 26), px(l.picture + 10)), number, &font_small, COLOR_CHALK, 0, 60);
    lv_obj_align(o, LV_ALIGN_CENTER, 0, 0);
  }
  for (int i = 0; i < l.count; i++) {
    const int y = l.text + i * ROW;
    const Span free = spanOf(i);
    const std::string row = fit(l.rows[i], px(free.width), &font_small);
    lv_obj_t* o = lv_label_create(root);
    lv_obj_set_style_text_font(o, &font_small, 0);
    lv_obj_set_style_text_color(o, col(color), 0);
    lv_label_set_text(o, row.c_str());
    lv_obj_align(o, LV_ALIGN_CENTER, lv_coord_t(px(place(free, widthOf(row, &font_small) * 466 / D))), lv_coord_t(px(y)));
  }
}

const Habit& habitAt(int index) { return app->config().habits[size_t(index)]; }
// How far it is, with the round that has been started.
float progress(const Habit& h, const State& st) { return float(st.completions) + float(st.setsToday) / float(h.sets); }

void wheelScreen(const std::vector<int>& items) {
  const int first = app->pageStart(), size = app->perPage(), n = std::min(size, int(items.size()) - first);
  const int pages = (int(items.size()) + size - 1) / size;
  rimState = {};
  rimState.kind = Rim::Wheel;
  // Two halves lie on top of each other, that leaves more room for names. Everything else starts at twelve.
  rimState.start = n == 2 ? 180 : 270;
  const float step = 360.f / float(n);
  for (int i = 0; i < n; i++) {
    const Habit& h = habitAt(items[size_t(first + i)]);
    const State st = app->state(h);
    const int k = h.kind;
    const float share = h.goal.atMost || st.look == Look::Free ? 0
                        : h.goal.every                         ? float(st.doneToday ? 1 : 0)
                                                               : progress(h, st) / float(h.goal.times);
    rimState.wheel.push_back({KIND_COLOR[k], st.look, share});
    // Something to avoid is neither open nor done: dark, but in its colour, with a sign of its own.
    const bool bright = st.look == Look::Open || st.look == Look::Free;
    const uint32_t ink = bright ? KIND_ON[k] : st.look == Look::Avoid ? mix(KIND_COLOR[k], COLOR_CHALK, 45) : QUIET;
    const lv_img_dsc_t* sign = st.look == Look::Done ? &icon_done : st.look == Look::Avoid ? &icon_avoid_small : nullptr;
    // Without a target there is no done, only how often.
    const std::string number = st.look == Look::Free && st.completions ? std::to_string(st.completions) : "";
    label(h.name, KIND_SMALL[k], ink, sign, number, std::fmod(rimState.start + float(i) * step, 360.f), step);
  }
  int open = 0, done = 0, free = 0;
  for (int i : items) {
    const State st = app->stateAt(i);
    open += st.look == Look::Open;
    done += st.look == Look::Done && st.doneToday;
    free += st.look == Look::Free && st.completions;
  }
  // Without any target, the first entry of the day is worth a smile.
  rimState.smile = open + done ? float(done) / float(open + done) : free ? 1 : 0;
  if (app->focused()) {
    rimState.focus = app->cursor() - first;
    lv_obj_t* l = text(root, habitAt(items[size_t(app->cursor())]).name, &font_small, COLOR_CHALK, 0, 136);
    lv_obj_align(l, LV_ALIGN_CENTER, 0, 0);
  } else {
    rimState.face = true;
    for (int i = 0; i < pages && pages > 1; i++)
      disc(root, px(9), i == first / size ? uint32_t(COLOR_CHALK) : uint32_t(COLOR_GROOVE), px((2 * i - pages + 1) * 8), px(62));
  }
  if (app->offline()) icon(root, &icon_offline, QUIET, 0, px(-54));
  lv_obj_invalidate(rim);
}

// Which segment is under the finger, -1 for the middle.
int segmentAt(const lv_point_t& p) {
  const float x = float(p.x) - float(D) / 2, y = float(p.y) - float(D) / 2;
  if (std::hypot(x, y) < float(px(MIDDLE)) || rimState.wheel.empty()) return -1;
  const float step = 360.f / float(rimState.wheel.size());
  return int(std::fmod(std::atan2(y, x) * 180 / 3.14159265f - rimState.start + 720, 360.f) / step);
}

// --- one habit -----------------------------------------------------------------------------

// Name, details and standing flow downwards, so a long name never covers them.
void lines(int top, const std::string& name, std::initializer_list<std::string> more) {
  lv_obj_t* above = text(root, name, &font_text, COLOR_CHALK, 0, 330);
  lv_obj_set_style_text_line_space(above, lv_coord_t(px(-4)), 0);
  lv_obj_align(above, LV_ALIGN_TOP_MID, 0, lv_coord_t(px(top)));
  for (const std::string& line : more) {
    if (line.empty()) continue;
    lv_obj_t* l = text(root, line, &font_text, QUIET, 0, 330);
    lv_label_set_long_mode(l, LV_LABEL_LONG_DOT);
    lv_obj_set_size(l, lv_coord_t(px(330)), lv_coord_t(lv_font_get_line_height(&font_text)));
    lv_obj_align_to(l, above, LV_ALIGN_OUT_BOTTOM_MID, 0, lv_coord_t(px(3)));
    above = l;
  }
}

// With a single habit there is nothing to choose from, so it gets the whole display.
void singleScreen(const Habit& h) {
  const State st = app->state(h);
  const bool full = h.goal.every ? st.done : !h.goal.times && st.completions;
  setRim(KIND_COLOR[h.kind], std::max(1, h.goal.times), st.look == Look::Avoid ? 0 : full ? 1.f : progress(h, st));
  habitIcon(h, 158, 0, -72);
  // "Open today" says less than what the user has tied the habit to.
  const std::string starts = st.look == Look::Open && h.goal.times <= 1 ? cue(h.trigger) : "";
  const std::string detail = h.goal.atMost ? limit(h.goal, st) : describe(h, st.setsToday);
  lines(262, h.name, {detail, starts.empty() ? standing(h.goal, st) : starts});
  offlineSign();
}

// One thing to tick off, again and again. The number is what matters, and every tap adds to it.
int lastNumber = -1;
int clockShown = -1;  // the minute on the display, -1 if there is none
std::string timeOfDay() {
  clockShown = app->clock();
  if (clockShown < 0) return "";
  const int m = clockShown % 60;
  return std::to_string(clockShown / 60) + (m < 10 ? ":0" : ":") + std::to_string(m);
}
void counterScreen(const Habit& h) {
  const State st = app->state(h);
  const int k = h.kind, n = st.completions;
  const bool more = lastNumber >= 0 && n > lastNumber;
  lastNumber = n;
  // With a goal or a limit, the rim shows how much of it is reached. Beyond that it stays full.
  setRim(KIND_COLOR[k], std::max(1, h.goal.times), h.goal.times ? float(std::min(n, h.goal.times)) : 0.f);
  if (more) {  // the colour closes in on the number
    lv_obj_t* pulse = disc(root, D, KIND_COLOR[k], 0, 0);
    lv_anim_t a;
    lv_anim_init(&a);
    lv_anim_set_var(&a, pulse);
    lv_anim_set_values(&a, D, 0);
    lv_anim_set_time(&a, 320);
    lv_anim_set_path_cb(&a, lv_anim_path_ease_in);
    lv_anim_set_exec_cb(&a, [](void* o, int32_t v) {
      lv_obj_set_size(static_cast<lv_obj_t*>(o), lv_coord_t(v), lv_coord_t(v));
      lv_obj_align(static_cast<lv_obj_t*>(o), LV_ALIGN_CENTER, 0, 0);
    });
    lv_anim_start(&a);
  }
  icon(disc(root, px(84), KIND_COLOR[k], 0, px(-136)), KIND_SMALL[k], KIND_ON[k]);
  const std::string number = std::to_string(n);
  newDigits(number, COLOR_CHALK, -32, number.size() > 3);
  const std::string used = h.goal.atMost ? limit(h.goal, st) : "";
  lines(286, h.name, {!used.empty() ? used : h.goal.any() ? standing(h.goal, st) : timeOfDay()});
  if (app->canUndo()) button(58, COLOR_GROOVE, &icon_undo, COLOR_CHALK, 0, 163, [] { app->undo(); });
  offlineSign();
}

void listScreen() {
  const auto items = app->items();
  if (app->counter()) return counterScreen(habitAt(items[0]));
  lastNumber = -1;
  if (items.size() == 1) return singleScreen(habitAt(items[0]));
  wheelScreen(items);
}

void readyScreen(const Habit& h) {
  const State st = app->state(h);
  const int k = h.kind;
  setRim(KIND_COLOR[k], 1, 0);
  if (h.goal.atMost) {
    lines(58, h.name, {sinceLast(st), limit(h.goal, st)});
    text(root, tr(T::puck_avoid_ask), &font_head, COLOR_CHALK, -32, 360);
    wordButton(130, KIND_COLOR[k], tr(T::puck_yes), &font_head, KIND_ON[k], 0, 62, [] { app->select(); });
    button(56, COLOR_GROOVE, &icon_close, COLOR_CHALK, 0, 162, [] { app->back(); });
    return;
  }
  const bool done = st.look == Look::Done;
  lines(58, h.name, {describe(h, st.setsToday), done ? standing(h.goal, st) : cue(h.trigger)});
  if (!done) text(root, tr(T::puck_ready), &font_head, COLOR_CHALK, -40);
  wordButton(130, KIND_COLOR[k], tr(done ? T::puck_again : T::puck_go), done ? &font_small : &font_head, KIND_ON[k], 0, 54,
             [] { app->select(); });
  button(56, COLOR_GROOVE, &icon_close, COLOR_CHALK, 0, 160, [] { app->back(); });
}

// Breathing: a disc that grows, rests and shrinks with the breath.
lv_obj_t *breath, *stepLabel, *roundLabel;
int phaseShown = -1;
bool breathes(StepType t) { return t == StepType::In || t == StepType::Hold || t == StepType::Out; }
int breathSize(const Interval& plan, const Phase& p) {
  constexpr int SMALL = 190, LARGE = 372;
  const StepType now = plan.steps[size_t(p.step)].type;
  const float share = float(p.passedMs) / float(p.lengthMs);
  if (now == StepType::In) return SMALL + int(float(LARGE - SMALL) * share);
  if (now == StepType::Out) return LARGE - int(float(LARGE - SMALL) * share);
  // Holding: as it was after the last breath
  const int n = int(plan.steps.size());
  for (int i = 1; i < n; i++) {
    const StepType before = plan.steps[size_t((p.step - i + n) % n)].type;
    if (before == StepType::In) return LARGE;
    if (before == StepType::Out) return SMALL;
  }
  return SMALL;
}

void runScreen(const Habit& h) {
  const int k = h.kind;
  const bool plan = h.mode == Mode::Interval;
  if (plan) {
    phaseShown = -1;
    breath = disc(root, px(10), mix(COLOR_BLACK, KIND_COLOR[k], 45), 0, 0);
    stepLabel = text(root, "", &font_head, COLOR_CHALK, -104, 340);
    roundLabel = text(root, "", &font_text, COLOR_CHALK, 62, 300);
  } else {
    lv_obj_t* line = disc(root, px(10), QUIET, 0, 0);
    lv_obj_set_size(line, lv_coord_t(px(190)), lv_coord_t(px(4)));
    lv_obj_align(line, LV_ALIGN_CENTER, 0, lv_coord_t(px(-2)));
    text(root, h.name, &font_text, COLOR_CHALK, 34, 330);
  }
  newDigits("0", COLOR_CHALK, plan ? -22 : -66);
  // Stopping a stopwatch is how it is meant to end. Stopping anything else means giving up on it.
  const bool stop = h.mode == Mode::Stopwatch;
  button(92, stop ? KIND_COLOR[k] : uint32_t(COLOR_GROOVE), stop ? &icon_stop : &icon_close, stop ? KIND_ON[k] : uint32_t(COLOR_CHALK), 0,
         132, [] { app->select(); });
}

void updateRun(const Habit& h) {
  const uint32_t ms = app->elapsedMs();
  const uint32_t color = KIND_COLOR[h.kind];
  if (h.mode == Mode::Stopwatch) {
    setDigits(clock(int(ms / 1000), 0));
    return setTicks(color, float(ms / 1000 % 60 + 1) / 60.f, 60);  // one round per minute
  }
  if (h.mode == Mode::Countdown) {
    setDigits(clock(std::max(0, h.target - int(ms / 1000)), h.target));
    return setTicks(color, 1.f - float(ms) / (float(h.target) * 1000.f), h.target);
  }
  const Phase p = app->phase();
  const Step& s = h.interval.steps[size_t(p.step)];
  const bool rest = s.type == StepType::Rest;
  if (p.number != phaseShown) {
    phaseShown = p.number;
    lv_label_set_text(stepLabel, stepName(s).c_str());
    lv_label_set_text(roundLabel,
                      h.interval.rounds == 1
                          ? h.name.c_str()
                          : tr(T::puck_round, {{"n", std::to_string(p.round + 1)}, {"sets", std::to_string(h.interval.rounds)}}).c_str());
    if (breathes(s.type))
      lv_obj_clear_flag(breath, LV_OBJ_FLAG_HIDDEN);
    else
      lv_obj_add_flag(breath, LV_OBJ_FLAG_HIDDEN);
  }
  if (breathes(s.type)) {
    const int size = px(breathSize(h.interval, p));
    lv_obj_set_size(breath, lv_coord_t(size), lv_coord_t(size));
    lv_obj_align(breath, LV_ALIGN_CENTER, 0, 0);
  }
  const int seconds = h.interval.seconds(s), passed = int(p.passedMs / 1000);
  setDigits(h.interval.unit == Unit::Counts ? std::to_string(std::min(passed + 1, seconds)) : clock(seconds - passed, seconds));
  setTicks(rest ? QUIET : color, 1.f - float(p.passedMs) / float(p.lengthMs), seconds);
}

void askScreen(const Habit& h) {
  const int k = h.kind;
  setRim(KIND_COLOR[k], 1, 1);
  text(root, h.name, &font_text, QUIET, -118, 300);
  text(root, tr(T::puck_ask), &font_head, COLOR_CHALK, -40, 340);
  struct Choice {
    bool yes;
    int x;
    uint32_t bg, fg;
    const lv_img_dsc_t* img;
    T word;
    Action act;
  };
  const Choice choices[] = {
      {false, -72, COLOR_GROOVE, COLOR_CHALK, &icon_close, T::puck_no, [] { app->answer(false); }},
      {true, 72, KIND_COLOR[k], KIND_ON[k], &icon_check, T::puck_yes, [] { app->answer(true); }},
  };
  for (const Choice& c : choices) {
    lv_obj_t* b = button(112, c.bg, c.img, c.fg, c.x, 62, c.act);
    if (app->focused() && app->saysYes() == c.yes) {  // where the buttons are
      lv_obj_set_style_outline_width(b, lv_coord_t(px(6)), 0);
      lv_obj_set_style_outline_pad(b, lv_coord_t(px(5)), 0);
      lv_obj_set_style_outline_color(b, col(COLOR_CHALK), 0);
      lv_obj_set_style_outline_opa(b, LV_OPA_COVER, 0);
    }
    lv_obj_align(text(root, tr(c.word), &font_text, COLOR_CHALK, 0, 120), LV_ALIGN_CENTER, lv_coord_t(px(c.x)), lv_coord_t(px(144)));
  }
}

void countScreen(const Habit& h) {
  const int k = h.kind;
  text(root, h.name, &font_text, QUIET, -132, 280);
  const std::string n = std::to_string(app->count());
  newDigits(n, COLOR_CHALK, h.unit.empty() ? -30 : -52, n.size() > 3);
  if (!h.unit.empty()) text(root, h.unit, &font_text, COLOR_CHALK, 16, 200);
  button(80, COLOR_GROOVE, &icon_minus, COLOR_CHALK, -128, 64, [] { app->adjust(-1); }, true);
  button(80, COLOR_GROOVE, &icon_plus, COLOR_CHALK, 128, 64, [] { app->adjust(1); }, true);
  button(100, KIND_COLOR[k], &icon_check, KIND_ON[k], 0, 122, [] { app->select(); });
}

void resultScreen(const Habit& h) {
  const Session& s = app->last();
  const int k = h.kind;
  if (h.goal.atMost) {  // noted, and that is all
    const State st = app->state(h);
    setRim(KIND_COLOR[k], 1, 0);
    text(root, h.name, &font_text, QUIET, -100, 300);
    text(root, tr(T::puck_avoid_noted), &font_head, COLOR_CHALK, -30, 340);
    text(root, limit(h.goal, st), &font_text, QUIET, 40, 320);
    if (app->canUndo()) button(76, COLOR_GROOVE, &icon_undo, COLOR_CHALK, 0, 130, [] { app->undo(); });
    return;
  }
  if (s.counts()) {
    setRim(KIND_COLOR[k], 1, 1);
    lv_obj_t* fill = disc(root, D, KIND_COLOR[k], 0, 0);
    lv_anim_t a;  // the colour fills the puck
    lv_anim_init(&a);
    lv_anim_set_var(&a, fill);
    lv_anim_set_values(&a, D / 3, D);
    lv_anim_set_time(&a, 260);
    lv_anim_set_path_cb(&a, lv_anim_path_ease_out);
    lv_anim_set_exec_cb(&a, [](void* o, int32_t v) {
      lv_obj_set_size(static_cast<lv_obj_t*>(o), lv_coord_t(v), lv_coord_t(v));
      lv_obj_align(static_cast<lv_obj_t*>(o), LV_ALIGN_CENTER, 0, 0);
    });
    lv_anim_start(&a);
    icon(root, &icon_check_big, KIND_ON[k], 0, px(-92));
    const std::string v = amount(h, s.value);
    text(root, v.empty() ? tr(T::puck_result_done) : v, &font_head, KIND_ON[k], 22);
    text(root, standing(h.goal, app->state(h)), &font_text, KIND_ON[k], 68);
    if (app->canUndo()) button(76, COLOR_INK, &icon_undo, COLOR_CHALK, 0, 148, [] { app->undo(); });
    return;
  }
  const bool early = s.value < s.target;
  setRim(KIND_COLOR[k], 1, early ? float(s.value) / float(s.target) : 0);
  if (early) {
    newDigits(h.mode == Mode::Count ? std::to_string(s.value) : clock(s.value, s.target), COLOR_CHALK, -66, s.value > 999);
    text(root, tr(T::puck_result_of, {{"amount", amount(h, s.target)}}), &font_text, QUIET, 20);
  } else {
    text(root, h.name, &font_text, QUIET, -104, 300);
    text(root, tr(T::puck_result_no), &font_head, COLOR_CHALK, -22, 340);
  }
  text(root, tr(T::puck_result_short), &font_text, early ? uint32_t(COLOR_CHALK) : QUIET, 62);
  button(84, KIND_COLOR[k], &icon_again, KIND_ON[k], -54, 138, [] { app->again(); });
  button(84, COLOR_GROOVE, &icon_close, COLOR_CHALK, 54, 138, [] { app->back(); });
}

// In the words of the user, if there are any. The name stands above them then.
void remindScreen(const Habit& h) {
  const int k = h.kind;
  const std::string& words = h.reminder.text;
  setRim(KIND_COLOR[k], 1, 0);
  icon(root, &icon_bell, KIND_COLOR[k], 0, px(-150));
  const bool many = words.size() > 30;
  text(root, !words.empty() ? h.name : tr(h.goal.atMost ? T::puck_remindNote : T::puck_remind), &font_text, QUIET, -98, 300);
  text(root, words.empty() ? h.name : words, many ? &font_text : &font_head, COLOR_CHALK, many ? -14 : -26, 330);
  if (app->alsoOpen()) text(root, tr(T::puck_remindMore, {{"n", std::to_string(app->alsoOpen())}}), &font_text, QUIET, 50, 300);
  if (h.goal.atMost) return void(button(92, KIND_COLOR[k], &icon_check, KIND_ON[k], 0, 122, [] { app->select(); }));
  button(92, KIND_COLOR[k], h.once() ? &icon_check : &icon_play, KIND_ON[k], -56, 122, [] { app->select(); });
  button(92, COLOR_GROOVE, &icon_close, COLOR_CHALK, 56, 122, [] { app->back(); });
}

void build() {
  clockShown = -1;
  lv_anim_del_all();
  digits = {};
  lv_obj_clean(root);
  const Habit* h = app->habit();
  const int k = h ? h->kind : 0;
  const bool asleep = app->screen() == Screen::Sleep;
  if (asleep)
    lv_obj_add_flag(rim, LV_OBJ_FLAG_HIDDEN);
  else
    lv_obj_clear_flag(rim, LV_OBJ_FLAG_HIDDEN);
  switch (app->screen()) {
    case Screen::Sleep: break;
    case Screen::Unpaired:
      setRim(COLOR_GROOVE, 1, 0);
      text(root, tr(T::puck_unpaired), &font_text, COLOR_CHALK, -98, 300);
      newDigits(app->code(), COLOR_CHALK, -22, true);
      text(root, tr(T::puck_unpairedHint), &font_text, QUIET, 74, 300);
      offlineSign();
      break;
    case Screen::Hello:
      setRim(KIND_COLOR[0], 1, 0);
      rimState.kind = Rim::Smile;
      for (int x : {-56, 56}) disc(root, px(62), COLOR_CHALK, px(x), px(-28));
      text(root, tr(T::puck_hello), &font_head, COLOR_CHALK, 72);
      offlineSign();
      break;
    case Screen::Remind: remindScreen(*h); break;
    case Screen::Empty:
      setRim(COLOR_GROOVE, 1, 0);
      icon(disc(root, px(158), COLOR_GROOVE, 0, px(-72)), &icon_plus, COLOR_CHALK);
      text(root, tr(T::puck_empty), &font_text, COLOR_CHALK, 48);
      text(root, tr(T::puck_emptyHint), &font_text, QUIET, 116, 280);
      break;
    case Screen::List: listScreen(); break;
    case Screen::Ready: readyScreen(*h); break;
    case Screen::Run: runScreen(*h); break;
    case Screen::Ask: askScreen(*h); break;
    case Screen::Count: countScreen(*h); break;
    case Screen::Result: resultScreen(*h); break;
  }
}

// Taps and swipes are told apart by where the finger lands and lifts. That does
// not depend on how often a board reads its touch controller.
lv_point_t touchStart;
void press(int segment) {
  if (rimState.pressed == segment) return;
  rimState.pressed = segment;
  lv_obj_invalidate(rim);
}
void onSwipe(int dx, int dy) {
  if (std::abs(dx) >= std::abs(dy)) return app->page(dx < 0 ? 1 : -1);
  if (dy > 0) app->back();
}
void onTap(const lv_point_t& p) {
  const Screen s = app->screen();
  if (s == Screen::List && rimState.kind == Rim::Wheel) {
    const int segment = segmentAt(p);
    if (segment >= 0) return app->pick(app->pageStart() + segment);
    return app->select();
  }
  // Everywhere else a decision needs a button.
  if (s == Screen::List || s == Screen::Sleep || s == Screen::Unpaired || s == Screen::Hello || s == Screen::Empty ||
      (s == Screen::Result && app->last().counts()))
    app->select();
}
void onTouch(lv_event_t* e) {
  if (lv_event_get_target(e) != lv_scr_act()) return;
  lv_point_t p;
  lv_indev_get_point(lv_indev_get_act(), &p);
  const bool wheel = app->screen() == Screen::List && rimState.kind == Rim::Wheel;
  if (lv_event_get_code(e) == LV_EVENT_PRESSED) {
    touchStart = p;
    if (wheel) press(segmentAt(p));
    return;
  }
  if (wheel) press(-1);
  const int dx = p.x - touchStart.x, dy = p.y - touchStart.y, far = px(45);
  if (std::abs(dx) < far && std::abs(dy) < far)
    onTap(p);
  else
    onSwipe(dx, dy);
}
}  // namespace

void uiInit(App& a, int diameter) {
  app = &a;
  D = diameter;
  lv_obj_t* scr = lv_scr_act();
  lv_obj_set_style_bg_color(scr, col(COLOR_BLACK), 0);
  lv_obj_clear_flag(scr, LV_OBJ_FLAG_SCROLLABLE);
  lv_obj_add_event_cb(scr, onTouch, LV_EVENT_PRESSED, nullptr);
  lv_obj_add_event_cb(scr, onTouch, LV_EVENT_RELEASED, nullptr);
  auto layer = [&] {
    lv_obj_t* o = lv_obj_create(scr);
    lv_obj_remove_style_all(o);
    lv_obj_set_size(o, lv_coord_t(D), lv_coord_t(D));
    lv_obj_clear_flag(o, lv_obj_flag_t(LV_OBJ_FLAG_CLICKABLE | LV_OBJ_FLAG_SCROLLABLE));
    return o;
  };
  rim = layer();
  lv_obj_add_event_cb(rim, drawRim, LV_EVENT_DRAW_MAIN, nullptr);
  root = layer();
}

void uiUpdate() {
  if (seen != app->version() || (clockShown >= 0 && clockShown != app->clock())) {
    seen = app->version();
    build();
  }
  const Screen s = app->screen();
  if (s == Screen::Run) updateRun(*app->habit());
  // The rim runs out while the puck waits for an answer.
  if (s == Screen::Ask || s == Screen::Count || s == Screen::Ready)
    setRim(s == Screen::Ready ? QUIET : KIND_COLOR[app->habit()->kind], 1, app->timeToDecide());
}
