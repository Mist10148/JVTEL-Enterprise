// Keep landing pages and sidebar visibility in step with the API.
export const NAV_GROUPS = [
  ['Daily work', [
    ['Dashboard', 'dashboard.html', 'dashboard', 'view'],
    ['Point of sale', 'pos.html', 'sales', 'create'],
    ['Inventory', 'inventory.html', 'inventory', 'view'],
  ]],
  ['Customers & warranty', [
    ['Customers', 'customers.html', 'customers', 'view'],
    ['Warranty', 'warranty.html', 'warranties', 'view'],
  ]],
  ['Administration', [
    ['Staff directory', 'users.html', 'user_management', 'view'],
    ['Settings', 'settings.html', 'settings', 'view'],
  ]],
];

const PAGE_LINKS = NAV_GROUPS.flatMap(([, links]) => links);

export function allowedPage(page, user, permissions) {
  if (page === 'receipt.html') return Boolean(permissions.sales?.view);
  const link = PAGE_LINKS.find(([, path]) => path === page);
  if (!link) return false;
  const [, , feature, action] = link;
  if (feature === 'user_management' || feature === 'settings') {
    return user.role === 'owner' && Boolean(permissions[feature]?.[action]);
  }
  return Boolean(permissions[feature]?.[action]);
}

export function firstAllowedPage(user, permissions) {
  return PAGE_LINKS.find(([, page]) => allowedPage(page, user, permissions))?.[1];
}
