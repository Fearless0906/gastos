from datetime import date, datetime
from zoneinfo import ZoneInfo

from django.test import SimpleTestCase

from ledger.manila import (
    date_in_month,
    days_left_including_today,
    manila_today,
    month_end,
    month_start,
    previous_month,
    shift_month,
    transaction_month,
)

UTC = ZoneInfo("UTC")
MANILA = ZoneInfo("Asia/Manila")


class ManilaMonthTests(SimpleTestCase):
    def test_today_uses_manila_calendar_across_utc_midnight(self):
        # 16:30 UTC on 31 Dec is already 1 Jan in Manila.
        now = datetime(2026, 12, 31, 16, 30, tzinfo=UTC)
        self.assertEqual(manila_today(now), date(2027, 1, 1))

    def test_late_manila_evening_stays_on_the_same_calendar_day(self):
        now = datetime(2026, 12, 31, 15, 30, tzinfo=UTC)  # 23:30 Manila
        self.assertEqual(manila_today(now), date(2026, 12, 31))

    def test_month_boundaries_for_december(self):
        day = date(2026, 12, 23)
        self.assertEqual(month_start(day), date(2026, 12, 1))
        self.assertEqual(month_end(day), date(2026, 12, 31))

    def test_days_left_including_today(self):
        self.assertEqual(days_left_including_today(date(2026, 12, 23)), 9)
        self.assertEqual(days_left_including_today(date(2026, 12, 31)), 1)
        self.assertEqual(days_left_including_today(date(2026, 2, 1)), 28)

    def test_transaction_belongs_to_month_of_its_date_not_created_at(self):
        self.assertEqual(transaction_month(date(2026, 1, 1)), date(2026, 1, 1))
        self.assertTrue(date_in_month(date(2026, 1, 31), date(2026, 1, 1)))
        self.assertFalse(date_in_month(date(2026, 2, 1), date(2026, 1, 1)))
        self.assertFalse(date_in_month(date(2025, 12, 31), date(2026, 1, 1)))

    def test_shift_month_across_year_boundary(self):
        self.assertEqual(previous_month(date(2026, 1, 15)), date(2025, 12, 1))
        self.assertEqual(shift_month(date(2026, 12, 23), 1), date(2027, 1, 1))
        self.assertEqual(shift_month(date(2026, 3, 31), -1), date(2026, 2, 1))
