// Who sees what (WBS rows 24-30, 32). Partner staff inherit their organisation's scope; internal staff are scoped
// to their service centres. Pure functions over the data, used by the store's selectors.
import type { DbState, Product, ProductFile, Rma, User } from '../data/types';

export const isPartner = (u: User | null | undefined) => !!u && (u.role === 'retailer' || u.role === 'distributor' || (u.role === 'tech' && !!u.orgId));
export const isThirdParty = (u: User | null | undefined) => !!u && u.role === 'tech' && !!u.orgId;
export const isEmbargoed = (iso: string | null | undefined, now = Date.now()) => !!iso && new Date(iso).getTime() > now;

/** Costs, prices and vendor data: Super Admin, Department Admins and CX (repair-or-credit decisions, row 62). */
export const seesCosts = (u: User | null | undefined) => !!u && (u.role === 'superadmin' || u.role === 'deptadmin' || u.role === 'cx');

export function orgOf(db: DbState, u: User | null | undefined) {
  return u?.orgId ? db.orgs.find((o) => o.id === u.orgId) || null : null;
}

/** Service centres a user works in: their own (internal), or their 3P organisation's. Empty array = all centres. */
export function centresOf(db: DbState, u: User): string[] {
  if (u.orgId) return orgOf(db, u)?.centreIds || [];
  return u.centreIds || [];
}

export function visibleRmas(db: DbState, u: User | null | undefined): Rma[] {
  if (!u) return [];
  switch (u.role) {
    case 'retailer': return db.rmas.filter((r) => r.orgId === u.orgId);
    case 'distributor': return [];
    case 'tech':
    case 'goodsin': {
      const centres = centresOf(db, u);
      return db.rmas.filter((r) => (centres.length === 0 || centres.includes(r.serviceCentreId)) && r.status !== 'PENDING' && r.status !== 'DECLINED');
    }
    default: return db.rmas;
  }
}

/** Partners see their organisation's brands and nothing under embargo (rows 27, 57); goods-in sees no product data (row 29). */
export function visibleProducts(db: DbState, u: User | null | undefined): Product[] {
  if (!u || u.role === 'goodsin') return [];
  if (u.role === 'retailer' || u.role === 'distributor') {
    const org = orgOf(db, u);
    return db.products.filter((p) => (!org || org.brands.includes(p.brand)) && !isEmbargoed(p.embargoDate));
  }
  return db.products;
}

/**
 * Files on a product a user may open: partners get marketing and sales material only (row 27), technicians the
 * service documents including embargoed ones but no marketing assets (row 26), CX both, admins everything.
 */
export function visibleFiles(u: User | null | undefined, p: Product): ProductFile[] {
  if (!u) return [];
  switch (u.role) {
    case 'retailer':
    case 'distributor':
      return p.files.filter((f) => f.area === 'marketing' && !isEmbargoed(f.embargoDate));
    case 'tech': return p.files.filter((f) => f.area === 'service');
    case 'cx': return p.files.filter((f) => f.area !== 'compliance');
    case 'goodsin': return [];
    default: return p.files;
  }
}

/** Department Admins manage their own department's files (row 25); the Super Admin manages all. */
export const canManageFile = (u: User | null | undefined, f: ProductFile) => !!u && (u.role === 'superadmin' || (u.role === 'deptadmin' && u.dept === f.dept));
export const canEditProduct = (u: User | null | undefined) => !!u && (u.role === 'superadmin' || (u.role === 'deptadmin' && (u.dept === 'Product' || u.dept === 'Compliance')));
