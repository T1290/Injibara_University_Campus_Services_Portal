import "dotenv/config";
import request from "supertest";
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";
import { createApp } from "./src/app";

const REGISTER: Array<{ name: string; officialId: string }> = [
  { name: "ABEBE ALEMU", officialId: "INU1700116" },
  { name: "HAILEYESUS ASCHENK", officialId: "INU1700608" },
  { name: "DAWIT MELKACHEW", officialId: "INU1700413" },
  { name: "EPHRATA HABTAMU", officialId: "INU1700473" },
  { name: "EYASU FASIKAW", officialId: "INU1601158" },
  { name: "BAYNESEGN ANDARGACHAW", officialId: "INU1700308" },
  { name: "KIDANEMARIAM GETNET", officialId: "INU1700658" },
  { name: "SAMUEL MEZIGEBU", officialId: "INU1700851" },
  { name: "GEBREMARIAM WORKINEH", officialId: "INU1700543" },
  { name: "SEWAREG MULAT", officialId: "INU1700876" },
  { name: "ETSEGENET BIMREW", officialId: "INU1700492" },
  { name: "NARDOS DAGNACHEW", officialId: "INU1700804" },
  { name: "YARED TILAHUN", officialId: "INU1701035" },
  { name: "SERKALEM ABINEH", officialId: "INU1700874" },
  { name: "TSEGAYE ABEBE", officialId: "INU1700978" },
  { name: "MEQKUANINT GETAHUN", officialId: "INU1700730" },
  { name: "FITALEW GEBIYAW", officialId: "INU1700533" },
  { name: "TIGIST KASSA", officialId: "INU1700947" },
  { name: "ESAYAS ALEMAYEHU", officialId: "INU1700483" },
  { name: "BETELHEM TEGEGNE", officialId: "INU1700336" },
  { name: "ABRHAM ALAYE", officialId: "INU1700154" },
  { name: "MESERET ABIYE", officialId: "INU1700746" },
  { name: "ABRHAM DEGU", officialId: "INU1700156" },
  { name: "ABRHAM SHIMEKA", officialId: "INU1700147" },
  { name: "MUHIDIN ARARSO", officialId: "INU1700781" },
  { name: "GENET ABEBAW", officialId: "INU1700557" },
  { name: "SHIBABAW KELEB", officialId: "INU1700881" },
  { name: "TUT MACHAR", officialId: "INU1700985" },
  { name: "HAILEMICHAEL BELAY", officialId: "INU1700606" },
  { name: "DAWIT TEREFE", officialId: "INU1701873" },
  { name: "SEBELEWORK MULUNEH", officialId: "INU1700853" },
  { name: "FIKIRTE YENEW", officialId: "INU1700525" },
];

interface AuditRow {
  no: number;
  name: string;
  email: string;
  status: string;
  role: string;
  initialHashMatches: boolean;
  login: string;
  dashboard: string;
  issues: string[];
}

async function main() {
  const p = new PrismaClient();
  const app = createApp();
  const results: AuditRow[] = [];

  for (const entry of REGISTER) {
    const accounts = await p.user.findMany({
      where: { fullName: { equals: entry.name, mode: "insensitive" } },
      select: {
        id: true,
        fullName: true,
        email: true,
        universityId: true,
        status: true,
        archivedAt: true,
        passwordHash: true,
        roles: { where: { isActive: true }, select: { role: { select: { code: true } } } },
      },
    });

    const issues: string[] = [];
    if (accounts.length === 0) issues.push("ACCOUNT MISSING");
    if (accounts.length > 1) issues.push(`DUPLICATE ACCOUNTS (${accounts.length})`);

    const user = accounts.find((a) => !a.archivedAt) ?? accounts[0];
    if (!user) {
      results.push({
        no: results.length + 1,
        name: entry.name,
        email: "",
        status: "",
        role: "",
        initialHashMatches: false,
        login: "NEEDS ATTENTION",
        dashboard: "",
        issues,
      });
      continue;
    }

    if (user.universityId !== entry.officialId) {
      issues.push(`UNIVERSITY ID ${user.universityId ?? "null"} != ${entry.officialId}`);
    }
    if (!user.email) issues.push("EMAIL MISSING");
    if (user.status !== "ACTIVE") issues.push(`STATUS ${user.status}`);
    if (user.archivedAt) issues.push("ARCHIVED");
    if (user.roles.length === 0) issues.push("NO ROLE");

    const initialHashMatches = await bcrypt.compare(`${entry.officialId}#`, user.passwordHash);

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: user.email, password: `${entry.officialId}#` });

    let dashboard = "";
    if (login.status === 200) {
      const token = login.body.data.token;
      const catalog = await request(app)
        .get("/api/v1/catalog/categories")
        .set("Authorization", `Bearer ${token}`);
      dashboard = String(catalog.status);
      const admin = await request(app)
        .get("/api/v1/admin/users")
        .set("Authorization", `Bearer ${token}`);
      const isAdmin = user.roles.some((r) => r.role.code === "SYSTEM_ADMIN");
      if (!isAdmin && admin.status !== 403) issues.push(`UNAUTHORIZED ADMIN ACCESS ${admin.status}`);
    } else if (initialHashMatches) {
      issues.push("LOGIN FAILED WITH VALID INITIAL HASH");
    } else {
      issues.push("PASSWORD CHANGED OR INVALID");
    }

    results.push({
      no: results.length + 1,
      name: entry.name,
      email: user.email,
      status: user.status,
      role: user.roles.map((r) => r.role.code).join(","),
      initialHashMatches,
      login: login.status === 200 ? "PASS" : login.status === 401 ? "FAIL" : `HTTP ${login.status}`,
      dashboard,
      issues,
    });
  }

  for (const r of results) {
    console.log(
      `${String(r.no).padStart(2)} ${r.name.padEnd(24)} ${(r.email || "MISSING").padEnd(26)} ${r.role.padEnd(13)} hash=${String(r.initialHashMatches).padEnd(5)} login=${r.login.padEnd(5)} dash=${r.dashboard} ${r.issues.length ? "ISSUES: " + r.issues.join("; ") : ""}`,
    );
  }

  console.log(
    "\nSUMMARY",
    JSON.stringify(
      {
        registerEntries: REGISTER.length,
        pass: results.filter((r) => r.login === "PASS").length,
        fail: results.filter((r) => r.login === "FAIL").length,
        needsAttention: results.filter((r) => r.login === "NEEDS ATTENTION").length,
        hashMismatch: results.filter((r) => !r.initialHashMatches).map((r) => r.name),
        withIssues: results.filter((r) => r.issues.length).map((r) => `${r.name}: ${r.issues.join("; ")}`),
      },
      null,
      1,
    ),
  );

  await p.$disconnect();
}

void main();
