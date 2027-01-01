// Calendar days in the user's time zone, given as a POSIX TZ string.
#pragma once
#include <cstdint>
#include <string>

struct Date {
  int y = 1970, m = 1, d = 1;
  std::string iso() const;
  int weekday() const;  // ISO, 1 is Monday
};
int64_t daysFromCivil(int y, int m, int d);
Date civilFromDays(int64_t days);
Date parseDate(const std::string& iso);
int64_t dayNumber(const Date& d);

int utcOffset(int64_t utc, const std::string& posixTz);  // seconds east of UTC
Date localDate(int64_t utc, const std::string& posixTz);
std::string isoDateTime(int64_t utc, const std::string& posixTz);
Date periodStart(const Date& day, char period);  // 'd', 'w' or 'm'
