# Gastos

Personal expense tracker for Philippine pesos. Calendar dates use Asia/Manila. Phases 1 and 2 are local-only: the Expo app saves to SQLite on the device. Django holds the same data model for later API and sync work.

## What phase 1 includes

- Accounts and categories
- Add expense with a keypad, remembered last account, date, and note
- Income and transfers from Transactions
- Transactions grouped by day, with search, filters, edit, and delete with undo
- Account balances calculated from transactions
- Light and dark mode
- Loading, empty, error, and offline states on these screens

## What phase 2 includes

- Home: spent this month, budget left, safe to spend per day or the overspent amount, top categories, upcoming bills empty state, and recent transactions
- Budget: monthly amount per category, progress bar, 80% and 100% warnings with text and icons, and copy last month
- Reports: spending by category, a 6-month trend, and comparison with last month

Safe to spend per day is `(total budget − spending in budgeted categories this month) / days left including today`, rounded half up to the nearest centavo. The daily figure is never shown below zero; Home shows the overspent amount instead. Transfers never count as spending. If this month has no budget, Home shows spent this month and asks you to set a budget.

Login, bills, CSV export, and app lock are later phases.

## Windows setup

Install these first:

- Python 3.12 from https://www.python.org/downloads/windows/ (check **Add python.exe to PATH**)
- Node.js 22 LTS from https://nodejs.org/
- Git for Windows, if you clone the repo

Open **Command Prompt** or **PowerShell** in the project folder.

### Backend

```bat
cd backend
py -3.12 -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py test
python manage.py runserver
```

The API listens at `http://127.0.0.1:8000/`. Phase 1 does not require the server for the phone app. Local Django uses SQLite unless `POSTGRES_DB` is set in `.env`.

Leave `DJANGO_SECRET_KEY` in `.env` for local use. Do not commit `.env`.

### Mobile app

In a second terminal:

```bat
cd mobile
npm install
npx expo start
```

Then:

- Press `a` for an Android emulator, or scan the QR code with Expo Go on a phone
- Press `w` to open the web build

On first launch the app seeds the starter expense categories: Food, Groceries, Transport, Bills, Load/Internet, Rent, Health, Family, Shopping, Savings, Other. Create at least one account before saving an expense.

### Checks

Backend:

```bat
cd backend
.venv\Scripts\activate
python manage.py test
ruff check .
```

Mobile:

```bat
cd mobile
npm test
npm run lint
npm run typecheck
```

## Project layout

- `backend/` — Django, Django REST Framework, SimpleJWT. SQLite for local development, PostgreSQL when `POSTGRES_DB` is set.
- `mobile/` — Expo, React Native, TypeScript, Expo Router, NativeWind, TanStack Query, React Hook Form, Zod, expo-sqlite.

Money is `Decimal(12,2)` on the server and integer centavos on the device. Amounts must be greater than zero. Deletes are soft deletes.
