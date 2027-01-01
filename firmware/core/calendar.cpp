#include "calendar.h"

#include <cstdio>
#include <cstdlib>

int64_t daysFromCivil(int y, int m, int d) {
  y -= m <= 2;
  const int64_t era = (y >= 0 ? y : y - 399) / 400;
  const unsigned yoe = unsigned(y - era * 400);
  const unsigned doy = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1;
  const unsigned doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
  return era * 146097 + int64_t(doe) - 719468;
}

Date civilFromDays(int64_t z) {
  z += 719468;
  const int64_t era = (z >= 0 ? z : z - 146096) / 146097;
  const unsigned doe = unsigned(z - era * 146097);
  const unsigned yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
  const unsigned doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
  const unsigned mp = (5 * doy + 2) / 153;
  Date r;
  r.d = int(doy - (153 * mp + 2) / 5 + 1);
  r.m = int(mp < 10 ? mp + 3 : mp - 9);
  r.y = int(yoe + era * 400) + (r.m <= 2);
  return r;
}

int64_t dayNumber(const Date& d) { return daysFromCivil(d.y, d.m, d.d); }

std::string Date::iso() const {
  char b[40];
  snprintf(b, sizeof b, "%04d-%02d-%02d", y, m, d);
  return b;
}
int Date::weekday() const { return int(((dayNumber(*this) + 3) % 7 + 7) % 7) + 1; }

Date parseDate(const std::string& s) {
  Date d;
  sscanf(s.c_str(), "%d-%d-%d", &d.y, &d.m, &d.d);
  return d;
}

namespace {
struct Rule {
  int m = 0, w = 0, d = 0, time = 7200;
};
struct Zone {
  int std = 0, dst = 0;
  bool hasDst = false;
  Rule start, end;
};

void skipName(const char*& p) {
  if (*p == '<') {
    while (*p && *p != '>') p++;
    if (*p) p++;
    return;
  }
  while ((*p >= 'A' && *p <= 'Z') || (*p >= 'a' && *p <= 'z')) p++;
}
int readTime(const char*& p) {
  int sign = 1;
  if (*p == '-') {
    sign = -1;
    p++;
  } else if (*p == '+')
    p++;
  int parts[3] = {0, 0, 0};
  for (int i = 0; i < 3; i++) {
    char* e;
    parts[i] = int(strtol(p, &e, 10));
    p = e;
    if (*p != ':') break;
    p++;
  }
  return sign * (parts[0] * 3600 + parts[1] * 60 + parts[2]);
}
Rule readRule(const char*& p) {
  Rule r;
  int n = 0;
  if (sscanf(p, ",M%d.%d.%d%n", &r.m, &r.w, &r.d, &n) == 3) p += n;
  if (*p == '/') {
    p++;
    r.time = readTime(p);
  }
  return r;
}
Zone parseZone(const std::string& tz) {
  Zone z;
  const char* p = tz.c_str();
  skipName(p);
  z.std = -readTime(p);
  if (*p && *p != ',') {
    z.hasDst = true;
    skipName(p);
    z.dst = (*p && *p != ',') ? -readTime(p) : z.std + 3600;
    z.start = readRule(p);
    z.end = readRule(p);
    if (!z.start.m || !z.end.m) z.hasDst = false;  // only the M form is supported
  }
  return z;
}
int64_t ruleAt(int year, const Rule& r) {  // local wall time as seconds
  const int64_t first = daysFromCivil(year, r.m, 1);
  const int wd = int(((first + 4) % 7 + 7) % 7);  // 0 is Sunday
  int day = 1 + (r.d - wd + 7) % 7 + (r.w - 1) * 7;
  const int64_t next = r.m == 12 ? daysFromCivil(year + 1, 1, 1) : daysFromCivil(year, r.m + 1, 1);
  while (day > int(next - first)) day -= 7;
  return (first + day - 1) * 86400 + r.time;
}
int64_t floorDays(int64_t s) { return (s >= 0 ? s : s - 86399) / 86400; }
}  // namespace

int utcOffset(int64_t utc, const std::string& posixTz) {
  const Zone z = parseZone(posixTz);
  if (!z.hasDst) return z.std;
  const int year = civilFromDays(floorDays(utc + z.std)).y;
  const int64_t on = ruleAt(year, z.start) - z.std, off = ruleAt(year, z.end) - z.dst;
  const bool dst = on < off ? (utc >= on && utc < off) : (utc >= on || utc < off);
  return dst ? z.dst : z.std;
}

Date localDate(int64_t utc, const std::string& tz) { return civilFromDays(floorDays(utc + utcOffset(utc, tz))); }

std::string isoDateTime(int64_t utc, const std::string& tz) {
  const int off = utcOffset(utc, tz);
  const int64_t t = utc + off, day = floorDays(t);
  const int s = int(t - day * 86400), a = off < 0 ? -off : off;
  char b[48];
  snprintf(b, sizeof b, "%sT%02d:%02d:%02d%c%02d:%02d", civilFromDays(day).iso().c_str(), s / 3600, s / 60 % 60, s % 60,
           off < 0 ? '-' : '+', a / 3600, a / 60 % 60);
  return b;
}

Date periodStart(const Date& day, char period) {
  if (period == 'w') return civilFromDays(dayNumber(day) - (day.weekday() - 1));
  Date r = day;
  if (period == 'm') r.d = 1;
  return r;
}
