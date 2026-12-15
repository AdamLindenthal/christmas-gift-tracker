# 🎄 Vánoční Dárky (Christmas Gift Tracker) 🎁

A festive, modern web application for tracking Christmas gifts, recipients, and shopping status, localized in Czech.

![Christmas Gift Tracker](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white)

## Features

- 🎅 **Individual Accounts** - Two predefined username/password accounts with private recipient cards
- 👥 **People Management** - Track gifts for family and friends
- 🎁 **Gift Tracking** - Manage gift ideas, orders, and delivery status
- 📅 **Year Selector** - Keep each Christmas's recipients, gifts, and spending together
- 💰 **Spending Tracking** - Track total spending per person (in Kč)
- 🇨🇿 **Czech Localization** - Fully localized interface and currency
- 📱 **Responsive Design** - Works on desktop, tablet, and mobile
- ❄️ **Festive UI** - Christmas-themed design with snowflakes and holiday colors

## Quick Start

### Prerequisites

- Node.js 22.13+ installed
- npm
- A PostgreSQL database for development

### Installation

1. **Clone the repository**
   ```bash
   cd christmas-gift-tracker
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   Create `.env` using the [development settings](#environment-variables). Point it at your development PostgreSQL database.

4. **Set up the database**
   ```bash
   npx prisma migrate dev
   ```

5. **Run the development server**
   ```bash
   npm run dev
   ```

6. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Deployment

The production app runs on Vercel with Neon PostgreSQL. Vercel builds the app from `main`. The app generates Prisma Client during install, and schema migrations are a separate step. Run `prisma migrate deploy` against the production database before pushing a release that depends on a new migration. See the [deployment walkthrough](./docs/walkthrough.md#deployment-instructions) for the exact command and verification steps.

## Usage

### Accounts and Private Cards

There is no default password or self-registration. Configure the two accounts in your local, gitignored `.env` using `.env.example`, then run `npm run accounts:setup` after applying the database migrations. Passwords are stored as bcrypt hashes. See [account setup](docs/accounts.md) for deployment and password changes.

Sign in with your username and password. When adding or editing a recipient, choose **Sdílené — oba účty**, **Jen já**, or the other account. Visibility applies to the whole card and all its gifts. Existing cards stay shared. To prepare gifts for your wife privately, create her card with **Jen já**.

Private cards and their gifts are excluded from the other account’s API responses, lists, and spending totals. Deleting a recipient deletes its gifts too. Unassigned gifts are shared. Privacy is set separately for each year’s cards. Log out or use separate browser profiles on a shared device.

Gifts on private cards have a lock label, **Soukromý dárek · jen pro vás**. Uncheck **Zobrazit soukromé osoby a dárky** next to the view tabs to hide your private recipients and their gifts from both views and the recipient dropdowns. The gift count and spending totals follow the checkbox and include unassigned gifts in both modes. The checkbox starts checked and keeps its setting across tabs and years until you reload.

### Switching Years

The dashboard opens in the current year. Use **Rok** in the header to switch years. Each year has its own recipients, gifts, and spending totals. The year migration assigned existing records to **2025** and kept their recipient links.

### Adding People

1. Click the "+ Add Person" button
2. Enter name, relation (optional), and budget (optional)
3. Click Save

### Adding Gifts

1. Click "+ Add Gift"
2. Fill in gift details:
   - Name and recipient (required)
   - Price, description, product URL (optional)
   - Status: Idea → Ordered → Received → Wrapped → Given
   - Mark if the gift is at home
3. Click Save

### Tracking Budget

- View total spending at the top of the dashboard
- Each person card shows spent vs. budget
- Green progress bar = under budget
- Red progress bar = over budget

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Database**: PostgreSQL (Neon in production)
- **ORM**: Prisma
- **Authentication**: iron-session
- **Styling**: Tailwind CSS
- **Fonts**: Mountains of Christmas, Inter

## Project Structure

```
christmas-gift-tracker/
├── app/                    # Next.js app directory
│   ├── api/               # API routes
│   │   ├── auth/         # Authentication endpoints
│   │   ├── people/       # People CRUD
│   │   └── gifts/        # Gifts CRUD
│   ├── login/            # Login page
│   ├── page.tsx          # Main dashboard
│   └── globals.css       # Styles
├── components/            # React components
│   ├── PersonCard.tsx    # Person card component
│   └── GiftCard.tsx      # Gift card component
├── lib/                   # Utilities
│   ├── prisma.ts         # Prisma client
│   ├── auth.ts           # Session management
│   └── utils.ts          # Helper functions
├── prisma/
│   └── schema.prisma     # Database schema
└── middleware.ts          # Auth middleware
```

## Environment Variables

Create a `.env` file with:

```bash
# Development PostgreSQL connection
DATABASE_URL="postgresql://user:password@localhost:5432/christmas_gifts_dev"
DIRECT_URL="postgresql://user:password@localhost:5432/christmas_gifts_dev"

# Predefined accounts (used only by npm run accounts:setup)
ACCOUNT_1_USERNAME="adam"
ACCOUNT_1_NAME="Adam"
ACCOUNT_1_PASSWORD="<choose-a-password-at-least-12-characters>"
ACCOUNT_2_USERNAME="partner"
ACCOUNT_2_NAME="Partner"
ACCOUNT_2_PASSWORD="<choose-a-different-password-at-least-12-characters>"

# Session Secret (generate a random string)
SESSION_SECRET="your-random-32-char-secret"
```

Generate a secure session secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Development

```bash
# Run development server
npm run dev

# Generate Prisma client
npx prisma generate

# Create a migration
npx prisma migrate dev --name migration_name

# Open Prisma Studio
npx prisma studio

# Build for production
npm run build

# Start production server
npm start
```

## Security

> Each person signs in with an individual account. The server verifies card visibility on every people/gifts API request. Old shared-password sessions are rejected.

- Store your password securely
- Use a strong, unique password
- Choose a distinct password for each account
- Never commit `.env` to version control
- Use HTTPS in production (Vercel provides this automatically)

## License

MIT License - feel free to use this for your own Christmas gift tracking!

## Support

For issues or questions, please check the [walkthrough.md](./docs/walkthrough.md) for detailed documentation.

---

Made with ❤️ for tracking Christmas joy 🎄🎁

**Account setup**: [Configure the two accounts](docs/accounts.md).
