from calendar import monthrange
from datetime import date, datetime
from zoneinfo import ZoneInfo

MANILA = ZoneInfo("Asia/Manila")


def manila_today(now: datetime | None = None) -> date:
    current = now or datetime.now(tz=MANILA)
    if current.tzinfo is None:
        current = current.replace(tzinfo=MANILA)
    return current.astimezone(MANILA).date()


def month_start(day: date) -> date:
    return date(day.year, day.month, 1)


def month_end(day: date) -> date:
    last_day = monthrange(day.year, day.month)[1]
    return date(day.year, day.month, last_day)


def days_left_including_today(today: date) -> int:
    return month_end(today).day - today.day + 1


def transaction_month(transaction_date: date) -> date:
    """A transaction belongs to the Asia/Manila month of its calendar date."""
    return month_start(transaction_date)


def date_in_month(transaction_date: date, month: date) -> bool:
    start = month_start(month)
    return start <= transaction_date <= month_end(start)


def shift_month(day: date, months: int) -> date:
    month_index = day.year * 12 + (day.month - 1) + months
    year, month = divmod(month_index, 12)
    return date(year, month + 1, 1)


def previous_month(day: date) -> date:
    return shift_month(day, -1)
