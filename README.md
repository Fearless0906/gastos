# Gastos

Personal expense tracker for Philippine pesos. Calendar dates use Asia/Manila. The Expo app saves to SQLite first, then syncs with the Django API after login.

## What phase 1 includes

- Accounts and categories
- Add expense with a keypad, remembered last account, date, and note
- Income and transfers from Transactions
- Transactions grouped by day, with search, filters, edit, and delete with undo
- Account balances calculated from transactions
- Light and dark mode
- Loading, empty, error, and offline states on these screens

## What phase 2 includes

- Home: spent this month, budget left, safe to spend per day or the overspent amount, top categories, upcoming bills, and recent transactions
- Budget: monthly amount per category, progress bar, 80% and 100% warnings with text and icons, and copy last month
- Reports: spending by category, a 6-month trend, and comparison with last month

Safe to spend per day is `(total budget − spending in budgeted categories this month) / days left including today`, rounded half up to the nearest centavo. The daily figure is never shown below zero; Home shows the overspent amount instead. Transfers never count as spending. If this month has no budget, Home shows spent this month and asks you to set a budget.

## What phase 3 includes

- Email and password registration plus login
- Owner-scoped REST API with SimpleJWT
- Tokens stored with expo-secure-store
- Offline-first saves, then sync when the app opens, the connection returns, or you pull to refresh
- UUID upserts, deletion sync, and last-write-received-by-the-server conflict handling
- Visible sync status. Unsynced changes stay on the device. If a pending local edit loses a conflict, the app shows that it was overwritten.
- Before login, records use a local owner. First login assigns them to the signed-in user and syncs.
- Log out
- Users can only access their own data

## What phase 4 includes

- Bills: weekly, monthly, or yearly recurring expenses, with confirmation before recording each payment
- After a confirmed payment, Gastos writes the expense and moves the next due date forward by the frequency
- Inactive bills do not remind and do not record
- Local reminders at 09:00 Asia/Manila on the due date, and once the day before
- Home upcoming bills shows active bills due in the next 14 days
- CSV export of transactions for a chosen month: UTF-8, amounts in pesos with two decimals, Asia/Manila dates, deleted rows excluded
- App lock with biometrics or a PIN. The PIN hash stays in expo-secure-store on this device. It is never synced and never logged
- Recurring bills sync with the same UUID, deletion, and last-write-received-by-the-server rules as other records

## Windows setup

Install these first:

- Python 3.12 from https://www.python.org/downloads/windows/ (check **Add python.exe to PATH**)
- Node.js 22 LTS from https://nodejs.org/
- Git for Windows, if you clone the repo
- PostgreSQL, if you want the server database. SQLite remains valid for local Django development.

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
python manage.py runserver 0.0.0.0:8000
```

The API listens at `http://127.0.0.1:8000/` on this computer, and on the LAN at port 8000 so a phone can reach it. Local Django uses SQLite unless `POSTGRES_DB` is set in `.env`. If Windows Firewall asks, allow Python on private networks.

Leave `DJANGO_SECRET_KEY` in `.env` for local use. Do not commit `.env`.

#### PostgreSQL

Create a database, then set these values in `backend/.env`:

```bat
POSTGRES_DB=gastos
POSTGRES_USER=gastos
POSTGRES_PASSWORD=your-password
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
```

Then run `python manage.py migrate` again.

Register with `POST /api/auth/register/` and log in with `POST /api/auth/login/`, both using `email` and `password`. Send `Authorization: Bearer <access>` on later requests. Amounts in JSON are decimal strings such as `"150.50"`, never floats.

### Mobile app

In a second terminal:

```bat
cd mobile
copy .env.example .env
npm install
npx expo start
```

`mobile/.env` sets `EXPO_PUBLIC_API_URL`. The default `http://127.0.0.1:8000` works for web. On a phone or emulator, Gastos rewrites that loopback address to the computer that is serving the app. Start Django with `0.0.0.0:8000` so the phone can connect. Restart Expo after changing `.env`.

Then:

- Press `a` for an Android emulator, or scan the QR code with Expo Go on a phone
- Press `w` to open the web build

On first launch the app seeds the starter expense categories: Food, Groceries, Transport, Bills, Load/Internet, Rent, Health, Family, Shopping, Savings, Other. Create at least one account before saving an expense.

You can use the app before logging in. Open **Settings**, then **Create account** or **Log in**. The first login assigns local records to that user and syncs. Pull down on Home, Transactions, Budget, Reports, Bills, or Settings to sync again. **Log out** is on Settings.

Create at least one account before adding a bill. Open **Bills**, then **Add bill**. Choose amount, account, expense category, frequency, and next due date. **Record payment** asks for confirmation, then saves an expense dated today in Asia/Manila.

Allow notifications if the emulator or phone asks, so due-date reminders can appear. Reminders use 09:00 Asia/Manila. The web build does not schedule device notifications.

Open **Settings**, then **CSV export**, choose a month, and export. On the web build the browser downloads the file. On a phone or emulator the share sheet opens.

Open **Settings**, then **App lock**, to set a 4 to 8 digit PIN. Turn on biometrics if the device has them. The lock screen asks for biometrics or the PIN.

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
- `mobile/` — Expo, React Native, TypeScript, Expo Router, NativeWind, TanStack Query, React Hook Form, Zod, expo-sqlite, expo-secure-store, expo-notifications, expo-local-authentication.

Money is `Decimal(12,2)` on the server and integer centavos on the device. Amounts must be greater than zero. Deletes are soft deletes. The API never returns another user's row, even if the UUID is known.
