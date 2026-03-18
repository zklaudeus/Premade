// Cloud Functions entry point

// Projects
export {
  createProjectFn,
  getProjectsFn,
  updateProjectFn,
  deleteProjectFn,
} from "./functions/projects/index.ts";

// Products & Variables
export {
  createProductFn,
  getProductsByProjectFn,
  updateProductFn,
  deleteProductFn,
  createVariableFn,
  getVariablesByProductFn,
  updateVariableFn,
  deleteVariableFn,
} from "./functions/products/index.ts";

// Crews
export {
  createCrewFn,
  getCrewsFn,
  updateCrewFn,
  deleteCrewFn,
  addCrewMemberFn,
  removeCrewMemberFn,
} from "./functions/crews/index.ts";

// Workers
export {
  createWorkerFn,
  getWorkersFn,
  updateWorkerFn,
  deleteWorkerFn,
} from "./functions/workers/index.ts";

// Production
export {
  createProductionEntryFn,
  bulkCreateProductionEntriesFn,
  getProductionEntriesFn,
  updateProductionEntryFn,
  deleteProductionEntryFn,
} from "./functions/production/index.ts";

// Dispatch
export {
  createDispatchEntryFn,
  bulkCreateDispatchFn,
  getDispatchEntriesFn,
  updateDispatchEntryFn,
  deleteDispatchEntryFn,
} from "./functions/dispatch/index.ts";

// Billing
export {
  generateBillingReportFn,
  generateMonthlyBillingFn,
  generateWorkerBillingFn,
  getBillingEntriesFn,
  updateBillingStatusFn,
  deleteBillingEntryFn,
} from "./functions/billing/index.ts";

// Work Types
export {
  createWorkTypeFn,
  getWorkTypesFn,
  updateWorkTypeFn,
  deleteWorkTypeFn,
} from "./functions/work-types/index.ts";

// Invoices
export {
  createInvoiceFn,
  getInvoicesFn,
  updateInvoiceStatusFn,
  deleteInvoiceFn,
} from "./functions/invoices/index.ts";

// Users & Roles
export { setUserRoleFn, getUsersFn } from "./functions/users/index.ts";
