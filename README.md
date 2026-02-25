# Auto Shabani - B2B Auto Parts Platform

Professional B2B e-commerce platform for automotive spare parts wholesale. Built for businesses in Albania and beyond.

## Features

- **Product Catalog**: Comprehensive search by OEM, code, brand, or category
- **Shopping Cart**: Full cart management with quantity controls
- **Order Management**: Complete order tracking and status management
- **Admin Dashboard**: Advanced analytics, inventory management, and customer management
- **User Profiles**: Customer profile management with company details
- **Favorites**: Save favorite products for quick access
- **Product Comparison**: Compare up to 4 products side-by-side
- **Multi-language**: Albanian and English support
- **Responsive Design**: Optimized for desktop, tablet, and mobile devices

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **UI Components**: shadcn/ui, Radix UI, Tailwind CSS
- **State Management**: TanStack Query (React Query)
- **Backend**: Supabase (PostgreSQL, Auth, Storage)
- **Routing**: React Router DOM
- **Charts**: Recharts
- **PDF Generation**: jsPDF
- **Excel Export**: xlsx

## Getting Started

### Prerequisites

- Node.js 18+ and npm (or use [nvm](https://github.com/nvm-sh/nvm#installing-and-updating))
- Supabase account and project

### Installation

1. Clone the repository:
```sh
git clone <YOUR_GIT_URL>
cd auto-shabani-b2b-main
```

2. Install dependencies:
```sh
npm install
```

3. Set up environment variables:
   - Create a `.env` file in the root directory
   - Add your Supabase credentials:
     ```
     VITE_SUPABASE_URL=your_supabase_url
     VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
     ```

4. Run database migrations:
   - Apply all migrations from `supabase/migrations/` to your Supabase project

5. Start the development server:
```sh
npm run dev
```

The application will be available at `http://localhost:8080`

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## Project Structure

```
├── src/
│   ├── components/     # React components
│   ├── pages/          # Page components
│   ├── contexts/       # React contexts (Auth, Language)
│   ├── hooks/          # Custom React hooks
│   ├── lib/            # Utility functions
│   └── integrations/   # Supabase integration
├── supabase/
│   ├── functions/      # Edge functions
│   └── migrations/     # Database migrations
└── public/             # Static assets
```

## Deployment

### Vercel (Recommended)

1. Push your code to GitHub/GitLab/Bitbucket
2. Import your repository in [Vercel](https://vercel.com)
3. Add environment variables in project settings
4. Deploy

### Netlify

1. Push your code to a Git repository
2. Import in [Netlify](https://netlify.com)
3. Configure build settings:
   - Build command: `npm run build`
   - Publish directory: `dist`
4. Add environment variables
5. Deploy

### Environment Variables

Make sure to set these in your deployment platform:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

## Database Setup

1. Create a Supabase project
2. Run all migrations in order from `supabase/migrations/`
3. Set up Row Level Security (RLS) policies as defined in migrations
4. Configure storage buckets for product images

## License

Private - All rights reserved

## Support

For support, contact Auto Shabani support team.
