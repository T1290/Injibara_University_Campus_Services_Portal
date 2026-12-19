import { loadAccounts, REQUIRED_ROLES, safeSummary } from "./accounts";

try {
  const accounts = loadAccounts();
  if (accounts.length === 0) {
    console.log("NO CONFIGURATION: set E2E_ACCOUNTS or create e2e-accounts.local.json.");
    process.exitCode = 1;
  } else {
    const roles = REQUIRED_ROLES.filter((role) => accounts.some((account) => account.role === role));
    console.log(`OK: ${accounts.length} accounts loaded; all ${roles.length} required roles present.`);
    console.log(`Roles: ${roles.join(", ")}`);
    console.log(`Masked identities: ${safeSummary(accounts)}`);
  }
} catch (error) {
  console.error(`INVALID CONFIGURATION: ${(error as Error).message}`);
  process.exitCode = 1;
}
