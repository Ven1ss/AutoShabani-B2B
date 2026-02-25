import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { getConsent, getStoredPreferences, setStoredPreferences } from '@/lib/cookies';

type Language = 'en' | 'sq';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const translations = {
  en: {
    // Header & Navigation
    'nav.search': 'Search',
    'nav.cart': 'Cart',
    'nav.orders': 'Orders',
    'nav.profile': 'Profile',
    'nav.favorites': 'Favorites',
    'nav.admin': 'Admin',
    'nav.logout': 'Logout',
    'nav.login': 'Login',
    'nav.register': 'Register',
    'nav.home': 'Home',
    
    // Hero
    'hero.title': 'Find Your Auto Parts',
    'hero.subtitle': 'Professional B2B spare parts platform for your business',
    
    // Auth
    'auth.login': 'Login',
    'auth.register': 'Register',
    'auth.email': 'Email',
    'auth.password': 'Password',
    'auth.confirmPassword': 'Confirm Password',
    'auth.companyName': 'Company Name',
    'auth.fullName': 'Name & Surname',
    'auth.phone': 'Phone',
    'auth.address': 'Address',
    'auth.comment': 'Comments',
    'auth.fiscalNumber': 'Fiscal Number',
    'auth.vatRegistered': 'I am registered for VAT',
    'auth.vatNumber': 'VAT Number',
    'auth.forgotPassword': 'Forgot Password?',
    'auth.pendingTitle': 'Account Pending Approval',
    'auth.pendingMessage': 'Your account is awaiting admin approval. You will receive an email once approved.',
    'auth.resetPassword': 'Reset Password',
    'auth.sendResetLink': 'Send Reset Link',
    'auth.backToLogin': 'Back to Login',
    'auth.signInToAccount': 'Sign in to your account',
    'auth.createNewAccount': 'Create a new account',
    'auth.enterEmailReset': 'Enter your email to receive a reset link',
    'auth.optionalComments': 'Optional comments for admin',
    'auth.resetLinkSent': 'Password reset link sent to your email',
    'auth.yourComment': 'Your comment:',
    
    // Products
    'products.searchPlaceholder': 'Search by code, name, OEM, or brand...',
    'products.searchBrands': 'Search Brands',
    'products.addToCart': 'Add to Cart',
    'products.inStock': 'In Stock',
    'products.outOfStock': 'Out of Stock',
    'products.code': 'Code',
    'products.copyCode': 'Copy Code',
    'products.oem': 'OEM',
    'products.brand': 'Brand',
    'products.price': 'Price',
    'products.stock': 'Stock',
    'products.noProducts': 'No products found',
    'products.loading': 'Loading products...',
    'products.products': 'products',
    
    // Filters
    'filters.title': 'Filters',
    'filters.byCategory': 'Filter by Category',
    'filters.byBrand': 'Filter by Brand',
    'filters.allCategories': 'All Categories',
    'filters.allBrands': 'All Brands',
    'filters.reset': 'Reset Filters',
    'filters.sortByPrice': 'Sort by Price',
    'filters.priceLowestToHighest': 'Lowest to Highest',
    'filters.priceHighestToLowest': 'Highest to Lowest',
    'filters.showOutOfStock': 'Show out of stock',
    
    // Favorites
    'favorites.title': 'My Favorites',
    'favorites.add': 'Add to favorites',
    'favorites.remove': 'Remove from favorites',
    'favorites.added': 'Added to favorites',
    'favorites.removed': 'Removed from favorites',
    'favorites.empty': 'No favorite products yet',
    'favorites.startShopping': 'Start Shopping',
    
    // Comparison
    'comparison.title': 'Product Comparison',
    'comparison.add': 'Add to comparison',
    'comparison.remove': 'Remove from comparison',
    'comparison.maxReached': 'Maximum reached',
    'comparison.maxProducts': 'You can compare up to 4 products at once',
    'comparison.feature': 'Feature',
    'products.name': 'Product Name',
    'products.category': 'Category',
    'filters.searchCategory': 'Search category...',
    'filters.searchBrand': 'Search brand...',
    'filters.noCategoryFound': 'No category found.',
    'filters.noBrandFound': 'No brand found.',
    
    // Cart
    'cart.title': 'Shopping Cart',
    'cart.empty': 'Your cart is empty',
    'cart.quantity': 'Quantity',
    'cart.total': 'Total',
    'cart.placeOrder': 'Place Order',
    'cart.remove': 'Remove',
    'cart.items': 'items',
    'cart.viewCart': 'View Cart',
    'cart.continueShopping': 'Continue Shopping',
    'cart.paymentMethod': 'Payment Method',
    'cart.cash': 'Cash',
    'cart.bank': 'Bank',
    'cart.commentOptional': 'Comment (Optional)',
    'cart.addNotes': 'Add any notes...',
    'cart.itemRemoved': 'Item removed from cart',
    'cart.productUnavailable': 'Product no longer available',
    
    // Orders
    'orders.title': 'My Orders',
    'orders.orderNumber': 'Order',
    'orders.date': 'Date',
    'orders.status': 'Status',
    'orders.amount': 'Amount',
    'orders.pending': 'Pending',
    'orders.completed': 'Completed',
    'orders.cancelled': 'Cancelled',
    'orders.noOrders': 'No orders yet',
    'orders.startShopping': 'Start Shopping',
    'orders.downloadPDF': 'Download PDF',
    'orders.downloadExcel': 'Download Excel',
    'orders.payment': 'Payment',
    'orders.cashOnDelivery': 'Cash on Delivery',
    'orders.bankTransfer': 'Bank Transfer',
    'orders.comment': 'Comment',
    'orders.searchPlaceholder': 'Search by order ID, product name, code...',
    'orders.allStatuses': 'All Statuses',
    'orders.dateFrom': 'From Date',
    'orders.dateTo': 'To Date',
    'orders.selectDate': 'Select date',
    'orders.showingResults': 'Showing',
    'orders.of': 'of',
    'orders.orders': 'orders',
    'orders.noOrdersMatch': 'No orders match your filters',
    'orders.orderStatus': 'Order Status',
    'orders.items': 'Items',
    'orders.trackingNumber': 'Tracking Number',
    
    // Profile
    'profile.title': 'My Profile',
    'profile.information': 'Profile Information',
    'profile.description': 'Manage your account information and preferences',
    'profile.personalInfo': 'Personal Information',
    'profile.personalInfoDesc': 'Manage your account information and preferences',
    'profile.edit': 'Edit Profile',
    'profile.updated': 'Profile Updated',
    'profile.updateSuccess': 'Your profile has been updated successfully',
    'profile.emailCannotChange': 'Email cannot be changed',
    'profile.emailNote': 'Email cannot be changed. Contact admin if needed.',
    
    // Admin
    'admin.dashboard': 'Admin Dashboard',
    'admin.pendingApprovals': 'Pending Approvals',
    'admin.approvedUsers': 'Approved Customers',
    'admin.totalProducts': 'Total Products',
    'admin.totalRevenue': 'Total Revenue',
    'admin.approve': 'Approve',
    'admin.reject': 'Reject',
    'admin.products': 'Manage Products',
    'admin.orders': 'Recent Orders',
    'admin.markCompleted': 'Mark Completed',
    'admin.purchasePrice': 'Purchase Price',
    'admin.crossRef2': 'Cross Reference 2',
    'admin.pendingOrders': 'Pending Orders',
    'admin.adminRoles': 'Admin Roles',
    'admin.adminRolesManagement': 'Admin Roles Management',
    'admin.currentAdmins': 'Current Admins',
    'admin.addAdminRole': 'Add Admin Role',
    'admin.makeAdmin': 'Make Admin',
    'admin.remove': 'Remove',
    'admin.allUsersManagement': 'All Users Management',
    'admin.noOrdersYet': 'No orders yet',
    'admin.noPendingApprovals': 'No pending approvals',
    'admin.noApprovedUsers': 'No approved users',
    'admin.allUsersAreAdmins': 'All approved users are already admins',
    'admin.downloadCSV': 'Download CSV',
    'admin.orderItems': 'Order Items',
    'admin.complete': 'Complete',
    'admin.addProduct': 'Add Product',
    'admin.editProduct': 'Edit Product',
    'admin.addNewProduct': 'Add New Product',
    'admin.searchProducts': 'Search products...',
    'admin.productAdded': 'Product added successfully',
    'admin.productUpdated': 'Product updated',
    'admin.productDeleted': 'Product deleted',
    'admin.adminRoleAdded': 'Admin role added',
    'admin.adminRoleRemoved': 'Admin role removed',
    'admin.orderCompleted': 'Order marked as completed',
    
    // Product fields
    'product.name': 'Name',
    'product.code': 'Code',
    'product.brand': 'Brand',
    'product.category': 'Category',
    'product.oemNumber': 'OEM Number',
    'product.crossRef1': 'Cross Reference 1',
    'product.crossRef2': 'Cross Reference 2',
    'product.price': 'Price',
    'product.purchasePrice': 'Purchase Price',
    'product.stockQuantity': 'Stock Quantity',
    'product.imageUrl': 'Image URL',
    'product.save': 'Save',
    'product.cancel': 'Cancel',
    
    // Common
    'common.loading': 'Loading...',
    'common.error': 'Error',
    'common.add': 'Add',
    'common.pricesHidden': 'Prices hidden',
    'common.noImageAvailable': 'No Image Available',
    'common.yes': 'Yes',
    'common.no': 'No',
    'common.registered': 'Registered',
    'common.copied': 'Copied',
    'common.copyFailed': 'Failed to copy',
    'common.search': 'Search',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.saving': 'Saving...',

    // Cookie consent
    'cookie.message': 'We use cookies to remember your language and preferences. No passwords or sensitive data are stored. You can accept all or use essential only.',
    'cookie.accept': 'Accept all',
    'cookie.essentialOnly': 'Essential only',
    
    // Admin User Management
    'admin.userUpdated': 'User updated successfully',
    'admin.statusUpdated': 'User status updated',
    'admin.userDeleted': 'User deleted successfully',
    'admin.deactivate': 'Deactivate',
    'admin.approved': 'Approved',
    'admin.pending': 'Pending',
    'admin.rejected': 'Rejected',
    'admin.edit': 'Edit',
    'admin.delete': 'Delete',
    'admin.confirmDelete': 'Are you sure you want to delete this user? This action cannot be undone.',
    'admin.editUser': 'Edit User',
    
    // PDF Invoice
    'invoice.autoPartsAccessories': 'Auto Parts & Accessories',
    'invoice.invoice': 'INVOICE',
    'invoice.customer': 'Customer',
    'invoice.orderDetails': 'Order Details',
    'invoice.status': 'Status',
    'invoice.payment': 'Payment',
    'invoice.note': 'Note',
    'invoice.code': 'Code',
    'invoice.product': 'Product',
    'invoice.crossRef': 'Cross-Ref',
    'invoice.brand': 'Brand',
    'invoice.qty': 'Qty',
    'invoice.price': 'Price',
    'invoice.total': 'Total',
    'invoice.thankYou': 'Thank you for your business!',
    
    // Messages
    'message.loginSuccess': 'Login successful',
    'message.logoutSuccess': 'Logged out successfully',
    'message.registrationSuccess': 'Registration successful. Awaiting approval.',
    'message.addedToCart': 'Added to cart',
    'message.orderPlaced': 'Order placed successfully',
    'message.approvalSent': 'Approval email sent',
    'message.userApproved': 'User approved',
    'message.userRejected': 'User rejected',
    'message.validationError': 'Validation Error',
  },
  sq: {
    // Header & Navigation
    'nav.search': 'Kërko',
    'nav.cart': 'Shporta',
    'nav.orders': 'Porositë',
    'nav.profile': 'Profili',
    'nav.favorites': 'Të Preferuarat',
    'nav.admin': 'Admin',
    'nav.logout': 'Dilni',
    'nav.login': 'Hyrje',
    'nav.register': 'Regjistrohu',
    'nav.home': 'Kryefaqja',
    
    // Hero
    'hero.title': 'Gjej Pjesët e Makinës',
    'hero.subtitle': 'Platforma profesionale B2B për pjesë këmbimi për biznesin tuaj',
    
    // Auth
    'auth.login': 'Hyrje',
    'auth.register': 'Regjistrohu',
    'auth.email': 'Email',
    'auth.password': 'Fjalëkalimi',
    'auth.confirmPassword': 'Konfirmo Fjalëkalimin',
    'auth.companyName': 'Emri i Kompanisë',
    'auth.fullName': 'Emri dhe Mbiemri',
    'auth.phone': 'Telefoni',
    'auth.address': 'Adresa',
    'auth.comment': 'Komente',
    'auth.fiscalNumber': 'Numri Fiskal',
    'auth.vatRegistered': 'Jam i/e regjistruar në TVSH',
    'auth.vatNumber': 'Numri i TVSH',
    'auth.forgotPassword': 'Keni harruar fjalëkalimin?',
    'auth.pendingTitle': 'Llogaria në Pritje të Miratimit',
    'auth.pendingMessage': 'Llogaria juaj është në pritje të miratimit nga administratori. Do të merrni një email pasi të miratohet.',
    'auth.resetPassword': 'Rivendos Fjalëkalimin',
    'auth.sendResetLink': 'Dërgo Lidhjen',
    'auth.backToLogin': 'Kthehu te Hyrja',
    'auth.signInToAccount': 'Hyni në llogarinë tuaj',
    'auth.createNewAccount': 'Krijo një llogari të re',
    'auth.enterEmailReset': 'Vendosni emailin për të marrë lidhjen e rivendosjes',
    'auth.optionalComments': 'Komente opsionale për administratorin',
    'auth.resetLinkSent': 'Lidhja e rivendosjes u dërgua në emailin tuaj',
    'auth.yourComment': 'Komenti juaj:',
    
    // Products
    'products.searchPlaceholder': 'Kërko sipas kodit, emrit, OEM ose markës...',
    'products.searchBrands': 'Kërko Markat',
    'products.addToCart': 'Shto në Shportë',
    'products.inStock': 'Në Stok',
    'products.outOfStock': 'Jashtë Stokut',
    'products.code': 'Kodi',
    'products.copyCode': 'Kopjo Kodin',
    'products.oem': 'OEM',
    'products.brand': 'Marka',
    'products.price': 'Çmimi',
    'products.stock': 'Stoku',
    'products.noProducts': 'Nuk u gjetën produkte',
    'products.loading': 'Duke ngarkuar produktet...',
    'products.products': 'produkte',
    
    // Filters
    'filters.title': 'Filtrat',
    'filters.byCategory': 'Filtro sipas Kategorisë',
    'filters.byBrand': 'Filtro sipas Markës',
    'filters.allCategories': 'Të gjitha Kategoritë',
    'filters.allBrands': 'Të gjitha Markat',
    'filters.reset': 'Rivendos Filtrat',
    'filters.sortByPrice': 'Rendit sipas Çmimit',
    'filters.priceLowestToHighest': 'Nga më i ulët te më i lartë',
    'filters.priceHighestToLowest': 'Nga më i lartë te më i ulët',
    'filters.showOutOfStock': 'Shfaq jashtë stokut',
    
    // Favorites
    'favorites.title': 'Produktet e Mia të Preferuara',
    'favorites.add': 'Shto te të preferuarat',
    'favorites.remove': 'Hiq nga të preferuarat',
    'favorites.added': 'U shtua te të preferuarat',
    'favorites.removed': 'U hoq nga të preferuarat',
    'favorites.empty': 'Nuk ka produkte të preferuara ende',
    'favorites.startShopping': 'Fillo Blerjet',
    
    // Comparison
    'comparison.title': 'Krahasimi i Produkteve',
    'comparison.add': 'Shto në krahasim',
    'comparison.remove': 'Hiq nga krahasimi',
    'comparison.maxReached': 'Maksimumi u arrit',
    'comparison.maxProducts': 'Mund të krahasoni deri në 4 produkte njëherësh',
    'comparison.feature': 'Karakteristikë',
    'products.name': 'Emri i Produktit',
    'products.category': 'Kategoria',
    'filters.searchCategory': 'Kërko kategori...',
    'filters.searchBrand': 'Kërko markë...',
    'filters.noCategoryFound': 'Nuk u gjet kategori.',
    'filters.noBrandFound': 'Nuk u gjet markë.',
    
    // Cart
    'cart.title': 'Shporta e Blerjeve',
    'cart.empty': 'Shporta juaj është bosh',
    'cart.quantity': 'Sasia',
    'cart.total': 'Totali',
    'cart.placeOrder': 'Vendos Porosinë',
    'cart.remove': 'Hiq',
    'cart.items': 'artikuj',
    'cart.viewCart': 'Shiko Shportën',
    'cart.continueShopping': 'Vazhdo Blerjet',
    'cart.paymentMethod': 'Mënyra e Pagesës',
    'cart.cash': 'Para në Dorë',
    'cart.bank': 'Bankë',
    'cart.commentOptional': 'Koment (Opsionale)',
    'cart.addNotes': 'Shto shënime...',
    'cart.itemRemoved': 'Artikulli u hoq nga shporta',
    'cart.productUnavailable': 'Produkti nuk është më i disponueshëm',
    
    // Orders
    'orders.title': 'Porositë e Mia',
    'orders.orderNumber': 'Porosia',
    'orders.date': 'Data',
    'orders.status': 'Statusi',
    'orders.amount': 'Shuma',
    'orders.pending': 'Në Pritje',
    'orders.completed': 'E Përfunduar',
    'orders.cancelled': 'E Anuluar',
    'orders.noOrders': 'Nuk ka porosi ende',
    'orders.startShopping': 'Fillo Blerjet',
    'orders.downloadPDF': 'Shkarko PDF',
    'orders.downloadExcel': 'Shkarko Excel',
    'orders.payment': 'Pagesa',
    'orders.cashOnDelivery': 'Para në Dorë',
    'orders.bankTransfer': 'Transfer Bankar',
    'orders.comment': 'Koment',
    'orders.searchPlaceholder': 'Kërko sipas ID-së së porosisë, emrit të produktit, kodit...',
    'orders.allStatuses': 'Të gjitha Statuset',
    'orders.dateFrom': 'Nga Data',
    'orders.dateTo': 'Deri në Datë',
    'orders.selectDate': 'Zgjidh datën',
    'orders.showingResults': 'Duke shfaqur',
    'orders.of': 'nga',
    'orders.orders': 'porosi',
    'orders.noOrdersMatch': 'Asnjë porosi nuk përputhet me filtrat tuaja',
    'orders.orderStatus': 'Statusi i Porosisë',
    'orders.items': 'Artikuj',
    'orders.trackingNumber': 'Numri i Gjurmimit',
    
    // Profile
    'profile.title': 'Profili Im',
    'profile.information': 'Informacioni i Profilit',
    'profile.description': 'Menaxho informacionin dhe preferencat e llogarisë suaj',
    'profile.personalInfo': 'Informacioni Personal',
    'profile.personalInfoDesc': 'Menaxho informacionin dhe preferencat e llogarisë suaj',
    'profile.edit': 'Ndrysho Profilin',
    'profile.updated': 'Profili u Përditësua',
    'profile.updateSuccess': 'Profili juaj u përditësua me sukses',
    'profile.emailCannotChange': 'Email-i nuk mund të ndryshohet',
    'profile.emailNote': 'Email-i nuk mund të ndryshohet. Kontaktoni administratorin nëse është e nevojshme.',
    
    // Admin
    'admin.dashboard': 'Paneli Admin',
    'admin.pendingApprovals': 'Miratime në Pritje',
    'admin.approvedUsers': 'Klientët e Miratuar',
    'admin.totalProducts': 'Produktet Totale',
    'admin.totalRevenue': 'Të Ardhurat Totale',
    'admin.approve': 'Mirato',
    'admin.reject': 'Refuzo',
    'admin.products': 'Menaxho Produktet',
    'admin.orders': 'Porositë e Fundit',
    'admin.markCompleted': 'Shëno si të Përfunduar',
    'admin.purchasePrice': 'Çmimi i Blerjes',
    'admin.crossRef2': 'Referenca e Kryqëzuar 2',
    'admin.pendingOrders': 'Porosi në Pritje',
    'admin.adminRoles': 'Rolet Admin',
    'admin.adminRolesManagement': 'Menaxhimi i Roleve Admin',
    'admin.currentAdmins': 'Adminët Aktual',
    'admin.addAdminRole': 'Shto Rolin Admin',
    'admin.makeAdmin': 'Bëje Admin',
    'admin.remove': 'Hiq',
    'admin.allUsersManagement': 'Menaxhimi i të Gjithë Përdoruesve',
    'admin.noOrdersYet': 'Nuk ka porosi ende',
    'admin.noPendingApprovals': 'Nuk ka miratime në pritje',
    'admin.noApprovedUsers': 'Nuk ka përdorues të miratuar',
    'admin.allUsersAreAdmins': 'Të gjithë përdoruesit e miratuar janë tashmë admin',
    'admin.downloadCSV': 'Shkarko CSV',
    'admin.orderItems': 'Artikujt e Porosisë',
    'admin.complete': 'Përfundo',
    'admin.addProduct': 'Shto Produkt',
    'admin.editProduct': 'Modifiko Produktin',
    'admin.addNewProduct': 'Shto Produkt të Ri',
    'admin.searchProducts': 'Kërko produkte...',
    'admin.productAdded': 'Produkti u shtua me sukses',
    'admin.productUpdated': 'Produkti u përditësua',
    'admin.productDeleted': 'Produkti u fshi',
    'admin.adminRoleAdded': 'Roli admin u shtua',
    'admin.adminRoleRemoved': 'Roli admin u hoq',
    'admin.orderCompleted': 'Porosia u shënua si e përfunduar',
    
    // Product fields
    'product.name': 'Emri',
    'product.code': 'Kodi',
    'product.brand': 'Marka',
    'product.category': 'Kategoria',
    'product.oemNumber': 'Numri OEM',
    'product.crossRef1': 'Referenca e Kryqëzuar 1',
    'product.crossRef2': 'Referenca e Kryqëzuar 2',
    'product.price': 'Çmimi',
    'product.purchasePrice': 'Çmimi i Blerjes',
    'product.stockQuantity': 'Sasia në Stok',
    'product.imageUrl': 'URL e Imazhit',
    'product.save': 'Ruaj',
    'product.cancel': 'Anulo',
    
    // Common
    'common.loading': 'Duke ngarkuar...',
    'common.error': 'Gabim',
    'common.add': 'Shto',
    'common.pricesHidden': 'Çmimet të fshehura',
    'common.noImageAvailable': 'Nuk ka Imazh të Disponueshëm',
    'common.yes': 'Po',
    'common.no': 'Jo',
    'common.registered': 'Regjistruar',
    'common.copied': 'Kopjuar',
    'common.copyFailed': 'Dështoi kopjimi',
    'common.search': 'Kërko',
    'common.save': 'Ruaj',
    'common.cancel': 'Anulo',
    'common.saving': 'Duke ruajtur...',

    // Cookie consent
    'cookie.message': 'Përdorim cookies për të mbajtur gjuhën dhe preferencat. Nuk ruhen fjalëkalime apo të dhëna të ndjeshme. Mund të pranoni të gjitha ose vetëm ato thelbësore.',
    'cookie.accept': 'Prano të gjitha',
    'cookie.essentialOnly': 'Vetëm thelbësore',
    
    // Admin User Management
    'admin.userUpdated': 'Përdoruesi u përditësua me sukses',
    'admin.statusUpdated': 'Statusi i përdoruesit u përditësua',
    'admin.userDeleted': 'Përdoruesi u fshi me sukses',
    'admin.deactivate': 'Çaktivizo',
    'admin.approved': 'I Miratuar',
    'admin.pending': 'Në Pritje',
    'admin.rejected': 'I Refuzuar',
    'admin.edit': 'Modifiko',
    'admin.delete': 'Fshi',
    'admin.confirmDelete': 'Jeni i sigurt që doni të fshini këtë përdorues? Ky veprim nuk mund të zhbëhet.',
    'admin.editUser': 'Modifiko Përdoruesin',
    
    // PDF Invoice
    'invoice.autoPartsAccessories': 'Pjesë Këmbimi & Aksesorë',
    'invoice.invoice': 'FATURË',
    'invoice.customer': 'Klienti',
    'invoice.orderDetails': 'Detajet e Porosisë',
    'invoice.status': 'Statusi',
    'invoice.payment': 'Pagesa',
    'invoice.note': 'Shënim',
    'invoice.code': 'Kodi',
    'invoice.product': 'Produkti',
    'invoice.crossRef': 'Ref-Kryq',
    'invoice.brand': 'Marka',
    'invoice.qty': 'Sasia',
    'invoice.price': 'Çmimi',
    'invoice.total': 'Totali',
    'invoice.thankYou': 'Faleminderit për biznesin tuaj!',
    
    // Messages
    'message.loginSuccess': 'Hyrja u krye me sukses',
    'message.logoutSuccess': 'Dolët me sukses',
    'message.registrationSuccess': 'Regjistrimi u krye me sukses. Në pritje të miratimit.',
    'message.addedToCart': 'U shtua në shportë',
    'message.orderPlaced': 'Porosia u vendos me sukses',
    'message.approvalSent': 'Emaili i miratimit u dërgua',
    'message.userApproved': 'Përdoruesi u miratua',
    'message.userRejected': 'Përdoruesi u refuzua',
    'message.validationError': 'Gabim Validimi',
  },
};

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    if (getConsent() === 'all') {
      const prefs = getStoredPreferences();
      if (prefs?.language === 'en' || prefs?.language === 'sq') return prefs.language;
    }
    return 'sq';
  });

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    if (getConsent() === 'all') {
      setStoredPreferences({ ...getStoredPreferences(), language: lang });
    }
  }, []);

  const t = (key: string): string => {
    return translations[language][key as keyof typeof translations.en] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}