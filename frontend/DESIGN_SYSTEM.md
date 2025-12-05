# Design System & Component Refactoring Guide

## Overview
This guide explains the new design system architecture for consistent, maintainable UI across the wishlist app.

## New Structure

```
frontend/src/
├── styles/
│   └── theme.js          # Centralized design tokens
└── components/
    └── ui/
        ├── Button.jsx    # Reusable button component
        ├── Input.jsx     # Reusable input component
        ├── Card.jsx      # Reusable card component
        ├── Alert.jsx     # Reusable alert component
        └── index.js      # Barrel exports
```

## 1. Design Tokens (`theme.js`)

Centralized configuration for all styling:

```javascript
import { buttonVariants, inputStyles, cardStyles, alertStyles } from '../styles/theme';
```

**Benefits:**
- ✅ Change colors project-wide in one place
- ✅ Consistent spacing and sizing
- ✅ Easy to implement dark mode
- ✅ Type-safe design system

## 2. Reusable UI Components

### Button Component

**Before:**
```javascript
<button className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-semibold transition">
  Click Me
</button>
```

**After:**
```javascript
import { Button } from '../components/ui';

<Button variant="primary" size="md">Click Me</Button>
<Button variant="danger">Delete</Button>
<Button variant="secondary" size="sm">Cancel</Button>
```

**Variants:** primary, secondary, success, danger, outline  
**Sizes:** sm, md, lg

### Input Component

**Before:**
```javascript
<div className="mb-4">
  <label className="block text-gray-700 font-semibold mb-2">Email *</label>
  <input 
    type="email" 
    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
  />
</div>
```

**After:**
```javascript
import { Input } from '../components/ui';

<Input 
  label="Email" 
  type="email" 
  required 
  error={errors.email}
/>
```

### Card Component

**Before:**
```javascript
<div className="bg-neutral-200 rounded-lg shadow-md hover:shadow-xl transition transform hover:-translate-y-1">
  Content
</div>
```

**After:**
```javascript
import { Card } from '../components/ui';

<Card variant="hover">Content</Card>
<Card variant="interactive">Content</Card>
```

### Alert Component

**Before:**
```javascript
{error && (
  <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg flex items-center gap-2">
    <svg>...</svg>
    {error}
  </div>
)}
```

**After:**
```javascript
import { Alert } from '../components/ui';

{error && <Alert variant="error">{error}</Alert>}
<Alert variant="success">Item added!</Alert>
```

## 3. Example Refactoring

### Dashboard.jsx - Before & After

**Before:**
```javascript
<button className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-semibold transition shadow-lg hover:shadow-xl flex items-center gap-2">
  <svg className="w-5 h-5">...</svg>
  Create New Wishlist
</button>
```

**After:**
```javascript
import { Button } from '../components/ui';

<Button 
  variant="primary" 
  icon={<svg className="w-5 h-5">...</svg>}
>
  Create New Wishlist
</Button>
```

### AddItemModal.jsx - Before & After

**Before:**
```javascript
<div className="mb-4">
  <label className="block text-gray-700 font-semibold mb-2">Item Description *</label>
  <input
    type="text"
    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
    required
  />
</div>
```

**After:**
```javascript
import { Input } from '../components/ui';

<Input 
  label="Item Description" 
  required 
  placeholder="e.g., Wireless Headphones"
/>
```

## 4. Benefits

### Maintainability
- ✅ Change button color once, updates everywhere
- ✅ Consistent spacing and sizing
- ✅ Easier to onboard new developers

### Performance
- ✅ Smaller bundle size (less repeated code)
- ✅ Better tree-shaking

### Developer Experience
- ✅ Autocomplete with props
- ✅ Less typing
- ✅ Cleaner JSX

### Design Consistency
- ✅ Enforces design system
- ✅ Prevents one-off styles
- ✅ Easy to implement themes

## 5. Changing Colors Project-Wide

**Example: Change primary color from blue to purple**

Edit `frontend/src/styles/theme.js`:
```javascript
export const buttonVariants = {
  // Before: primary: 'bg-blue-600 hover:bg-blue-700 ...'
  primary: 'bg-purple-600 hover:bg-purple-700 text-white font-semibold transition',
};
```

**Result:** All buttons with `variant="primary"` update automatically! 🎉

## 6. Implementing Dark Mode

With this structure, dark mode is easy:

```javascript
// theme.js
export const getButtonVariant = (variant, isDark) => {
  if (isDark) {
    return darkButtonVariants[variant];
  }
  return lightButtonVariants[variant];
};
```

## 7. Next Steps to Refactor Existing Code

1. Replace all `<button>` elements with `<Button>` component
2. Replace all `<input>` elements with `<Input>` component
3. Replace card divs with `<Card>` component
4. Replace error/success messages with `<Alert>` component
5. Extract repeated SVG icons into icon components

## 8. Additional Recommendations

### Create Icon Components
```javascript
// components/icons/PlusIcon.jsx
export const PlusIcon = ({ className = "w-5 h-5" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
  </svg>
);
```

### Create Layout Components
```javascript
// components/layout/PageContainer.jsx
export const PageContainer = ({ children }) => (
  <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
    {children}
  </div>
);
```

## Summary

**Reusable Components Created:**
- ✅ `Button` - All button variants
- ✅ `Input` - Form inputs with labels/errors
- ✅ `Card` - Content cards
- ✅ `Alert` - Error/Success messages
- ✅ `theme.js` - Centralized styling

**Benefits:**
- 🎨 Easy theme changes
- 🔄 Consistent UI
- 📦 Smaller codebase
- ⚡ Better DX

**To apply this refactoring:** Start replacing components one page at a time, beginning with most-used elements like buttons and inputs.
