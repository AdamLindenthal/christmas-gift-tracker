# Vánoční Dárky (Christmas Gift Tracker) - Walkthrough

A festive, modern web application for tracking Christmas gifts, recipients, and shopping status, now fully localized in Czech.

![Application Demo](/Users/adam/.gemini/antigravity/brain/8bb92d93-a1fb-418c-9048-c8957cbe5004/board_view_1764757200297.png)

## What Was Built

### Tech Stack

- **Frontend**: Next.js 16 with TypeScript and React
- **Backend**: Next.js API Routes (serverless functions)
- **Database**: PostgreSQL (Neon in production)
- **ORM**: Prisma
- **Authentication**: iron-session with simple password protection
- **Styling**: Tailwind CSS with custom Christmas theme
- **Fonts**: Mountains of Christmas (headers), Inter (body)
- **Localization**: Czech (Čeština) language and currency (Kč)

### Architecture

```
christmas-gift-tracker/
├── app/
│   ├── api/
│   │   ├── auth/          # Login/logout endpoints
│   │   ├── people/        # CRUD for recipients
│   │   └── gifts/         # CRUD for gifts
│   ├── login/             # Login page
│   ├── page.tsx           # Main dashboard
│   └── globals.css        # Christmas theme
├── components/
│   ├── PersonCard.tsx     # Recipient card UI
│   └── GiftCard.tsx       # Gift card UI
├── lib/
│   ├── prisma.ts          # Database client
│   ├── auth.ts            # Session management
│   └── utils.ts           # Utilities
├── prisma/
│   └── schema.prisma      # Database schema
└── middleware.ts          # Route protection
```

## Implemented Features

### ✅ Authentication & Security

- **Individual accounts** - Two predefined username/password accounts with bcrypt-hashed passwords and private recipient cards
- **Session-based authentication** - Secure cookie-based sessions using iron-session
- **Route protection** - Middleware prevents unauthorized access to all pages except login
- **Predefined accounts** - Create two accounts with `npm run accounts:setup`; see [account setup](accounts.md)

### ✅ People Management

- **Add recipients** - Create new people with name and relation
- **Edit recipients** - Update person details
- **Delete recipients** - Remove people (cascade deletes their gifts)
- **Statistics** - Each card shows gift count and total spent

### ✅ Gift Tracking

- **Add gifts** - Create gifts with name, description, price, status, URL, notes
- **Edit gifts** - Update any gift details
- **Delete gifts** - Remove gifts from tracker
- **Multiple statuses**:
  - 💡 **Nápad** (Idea)
  - 📦 **Objednáno** (Ordered)
  - ✅ **Doručeno** (Received - implies "at home")
  - 🎁 **Zabaleno** (Wrapped)
  - 🎉 **Předáno** (Given)
- **Quick status changes** - Dropdown on hover for fast updates
- **Product links** - Store URLs to products for easy reference
- **Location tracking** - Note where the gift is hidden (e.g., "In the closet")

### ✅ Dashboard Views

- **👥 Přehled (Board) View** - Main view with person cards showing all their gifts.
  - **Drag and Drop** - Easily move gifts between people by dragging.
  - **Direct Editing** - Edit gifts directly from the person card.
- **🎁 Všechny dárky (All Gifts) View** - Complete list of all gifts.
  - **Unassigned Gifts** - Support for gifts not yet assigned to anyone.
  - **Filterable** - Filter by text search, person, or gift status.
  - **Sortable** - Sort table by name, person, price, or status.
  - **Grid/Table View** - Toggle between visual grid and detailed table view.

### ✅ Spending Tracking

- **Total Statistics** - Dashboard shows:
  - Total number of gifts
  - Total amount spent across all people (split by Spent / Planned)
- **Per-Person Tracking** - Each person card displays:
  - Number of gifts
  - Total spent (green) + Planned amount (grey)

### 4. Refined Price Display
The price display on person cards has been refined to clearly separate "Spent" and "Planned" amounts.
- **Spent**: Shown in green, representing the sum of prices for gifts that are not in the "Idea" state.
- **Planned**: Shown in grey with a "+" prefix, representing the sum of prices for gifts that are still just "Ideas".

### 5. Custom Deletion Confirmation
To improve user experience and prevent accidental deletions, a custom confirmation modal has been implemented for deleting both people and gifts. This replaces the native browser alert and provides a clearer, safer deletion process.
### ✅ Christmas Theme

- **Festive Design** - Red and green color scheme with gold accents
- **Custom Fonts** - Mountains of Christmas for headers, Inter for content
- **Snowflake Animations** - Falling snowflakes on login page
- **Gradient Backgrounds** - Warm, festive color gradients
- **Emoji Icons** - Christmas-themed emojis throughout (🎄, 🎁, 🎅, etc.)
- **Hover Effects** - Smooth transitions and scale effects
- **Custom Scrollbar** - Christmas red themed scrollbar

### ✅ Responsive Design

- **Mobile-First** - Optimized for phones and tablets
- **Card-based Layout** - Stacks nicely on smaller screens
- **Touch-Friendly** - Large buttons and clickable areas
- **Flexible Grid** - Adapts from 1 column (mobile) to 3 columns (desktop)

## Testing Results

### Automated Testing

Browser automation successfully tested:

1. ✅ **Login Flow** - Password authentication works correctly
2. ✅ **Add People** - Created "Mom" ($200 budget) and "Dad" ($150 budget)
3. ✅ **Add Gifts** - Created "Sweater" gift for Mom at $45.99
4. ✅ **Navigation** - Tabbed interface works across all views
5. ✅ **Data Persistence** - All data saved correctly to database
6. ✅ **Statistics** - Budget calculations and gift counts accurate

### Manual Verification Needed

- Gift status changes via hover dropdown (requires manual hover trigger)
- Mobile responsiveness on actual devices
- Production deployment on Vercel

## Database Schema

The [Prisma schema](../prisma/schema.prisma) defines the database models. Both people and gifts have a year. A gift can be assigned to a visible recipient from the same year. Recipient cards can be shared or private to one account. Deleting a recipient deletes its gifts so private gifts cannot become exposed as unassigned.

## Deployment Instructions

### Vercel project

The Vercel project **christmas-gift-tracker** deploys `main` from the GitHub repo **AdamLindenthal/christmas-gift-tracker**. Find releases by commit SHA on the [Vercel Deployments page](https://vercel.com/adam-lindenthals-projects/christmas-gift-tracker/deployments).

Vercel runs `npm run build` and the install step runs `prisma generate`. Database migrations run separately from the Vercel build and app startup. Releases with no pending schema changes can go straight to deployment.

For a new installation, import the GitHub repository into Vercel with the Next.js preset, connect a Neon PostgreSQL database, and set the [production environment variables](#production). Apply the migrations to that database before using the app.

### Apply a production migration

From the repository root, confirm that your local `.env.production.local` points to the Neon database attached to the live Vercel project. Put the direct connection string in `POSTGRES_URL_NON_POOLING` or `DIRECT_URL`. Keep the credentials in the local environment file.

Run the following command first with `status` to check for pending migrations. Set the last argument on the first line to `deploy` to apply them. The command supplies the direct URL to both environment variables used by the Prisma configuration.

```bash
node - status <<'NODE'
const { readFileSync } = require('node:fs')
const { spawnSync } = require('node:child_process')
const { parse } = require('dotenv')

const productionEnv = parse(readFileSync('.env.production.local'))
const directUrl = productionEnv.POSTGRES_URL_NON_POOLING || productionEnv.DIRECT_URL
if (!directUrl) throw new Error('Missing direct production database URL')

const action = process.argv[2]
if (action !== 'status' && action !== 'deploy') throw new Error('Use status or deploy')

const result = spawnSync('./node_modules/.bin/prisma', ['migrate', action], {
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: directUrl, DIRECT_URL: directUrl },
})
if (result.error) throw result.error
process.exit(result.status ?? 1)
NODE
```

After the migration succeeds, push the release to `main`. In Vercel, verify that the deployment for that commit shows **Ready** under **Production**. After releasing the year feature, open the live app and check that **Rok → 2025** shows the existing records and the current year shows only gifts added for that year.

### Alternative: Railway

If you prefer Railway for deployment:

1. Create account at [railway.app](https://railway.app)
2. Create new project from GitHub repo
3. Add PostgreSQL database
4. Set environment variables
5. Deploy automatically

## Environment Variables

### Development (`.env`)

```bash
DATABASE_URL="postgresql://user:password@localhost:5432/christmas_gifts_dev"
DIRECT_URL="postgresql://user:password@localhost:5432/christmas_gifts_dev"
# Account credentials: see accounts.md and .env.example
SESSION_SECRET="your-development-secret-min-32-chars"
```

### Production

```bash
DATABASE_URL="postgresql://..."  # Pooled Neon connection for the app
DIRECT_URL="postgresql://..."    # Direct Neon connection
# Provision account hashes separately: see accounts.md
SESSION_SECRET="<random-32-char-string>"
NODE_ENV="production"
```

**Generate secure session secret**:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Usage Instructions

### First Time Setup

1. Navigate to your deployed URL (or `http://localhost:3000`)
2. Sign in with one of the two predefined username/password accounts
3. Confirm the year in **Rok**, then add recipients and gifts for that year.

### Adding Recipients

1. Click "👥 People" tab
2. Click "+ Add Person" button
3. Fill in:
   - Name (required)
   - Budget (optional, in dollars)
4. Click "Save"

### Adding Gifts

1. Click "+ Add Gift" from any view
2. Fill in:
   - Gift Name (required)
   - For Whom (required, select from dropdown)
   - Description (optional)
   - Price (optional, in dollars)
   - Status (default: Idea)
   - Product URL (optional)
   - Notes (optional)
   - Check "At Home" if you already have it
3. Click "Save"

### Managing Gifts

- **View by Person**: Click on a person card to see only their gifts
- **View by Status**: Use tabs (Ideas, Ordered) to filter
- **Quick Status Change**: Hover over gift card, use dropdown
- **Edit**: Hover over card, click "Edit" button
- **Delete**: Hover over card, click "Delete" button
- **Toggle At Home**: Click 🏠 icon on gift card

### Tracking Budget

- Total stats shown at top of dashboard
- Each person card shows:
  - Spent amount
  - Budget amount (if set)
  - Progress bar (green = good, red = over budget)
  - Number of gifts

## Security Notes

> [!IMPORTANT]
> **Password Security**: Each account sees shared cards and cards private to that account. For production:
> - Use a strong, unique password
> - Share it only with trusted people
> - Change passwords using the [account setup script](accounts.md); this invalidates that account’s existing sessions
> - Consider adding two-factor auth if needed in the future

> [!WARNING]
> **Data Privacy**: Gift data is stored in a cloud database. If privacy is a concern, consider:
> - Self-hosting on a private server
> - Using encrypted database fields
> - Hosting locally only

## Future Enhancements

Potential features for future versions:

- **Image Uploads** - Upload gift images
- **Sharing** - Share gift ideas via link
- **Notifications** - Reminders for unordered gifts
- **Price History** - Track price changes for gifts
- **Gift Registry** - Integration with Amazon wishlist
- **Budget Analytics** - Charts and spending trends
- **Export/Import** - Backup data as JSON/CSV
- **Dark Mode** - Toggle for dark Christmas theme
- **Multiple Lists** - Support for different holidays

## Summary

✅ **Fully functional Christmas gift tracking application**
✅ **Modern, festive UI with Christmas theme**
✅ **Complete CRUD operations for people and gifts**
✅ **Budget tracking with visual progress indicators**
✅ **Multiple status tracking for gift lifecycle**
✅ **Secure password authentication**
✅ **Responsive design for mobile and desktop**
✅ **Ready for deployment to Vercel or Railway**

For the account privacy release, apply the migration and provision the two accounts before deployment, following [account setup](accounts.md). There is no default password.
