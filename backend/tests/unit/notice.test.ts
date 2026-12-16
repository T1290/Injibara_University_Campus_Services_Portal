import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../src/repositories/admin.repository", () => ({
  adminRepository: {
    runInTransaction: vi.fn(),
    listNotices: vi.fn(),
    countNotices: vi.fn(),
    findNoticeById: vi.fn(),
    createNotice: vi.fn(),
    updateNotice: vi.fn(),
    listActiveNotices: vi.fn(),
  },
}));

vi.mock("../../src/services/audit.service", () => ({ recordAudit: vi.fn() }));

import { createApp } from "../../src/app";
import { adminRepository } from "../../src/repositories/admin.repository";
import { recordAudit } from "../../src/services/audit.service";
import {
  createNotice,
  listActiveNotices,
  listNotices,
  publishNotice,
  updateNotice,
} from "../../src/services/admin.service";

const noticeId = "99999999-9999-4999-8999-999999999999";
const meta = { ipAddress: "127.0.0.1", userAgent: "vitest" };
const subject = { userId: "admin-1", roles: ["SYSTEM_ADMIN"] as const };

const existingNotice = {
  id: noticeId,
  title: "Planned water maintenance",
  description: "Water will be unavailable on Saturday.",
  isPublished: false,
  publishedAt: null,
  publishedByUserId: null,
  expiresAt: new Date("2030-01-01T00:00:00Z"),
  createdByUserId: "admin-1",
  createdAt: new Date(),
  updatedAt: new Date(),
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(adminRepository.runInTransaction).mockImplementation(
    ((work: (tx: unknown) => Promise<unknown>) => work({})) as never,
  );
  vi.mocked(adminRepository.findNoticeById).mockResolvedValue(existingNotice as never);
  vi.mocked(adminRepository.createNotice).mockResolvedValue(existingNotice as never);
  vi.mocked(adminRepository.updateNotice).mockResolvedValue({ ...existingNotice, isPublished: true } as never);
  vi.mocked(adminRepository.listNotices).mockResolvedValue([] as never);
  vi.mocked(adminRepository.countNotices).mockResolvedValue(0);
  vi.mocked(adminRepository.listActiveNotices).mockResolvedValue([] as never);
});

describe("service notice administration", () => {
  it("creates a notice and audits it", async () => {
    const result = await createNotice(
      subject,
      { title: "Planned water maintenance", description: "Water will be unavailable on Saturday." },
      meta,
    );

    expect(result.notice).toBe(existingNotice);
    expect(adminRepository.createNotice).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ createdByUserId: "admin-1", expiresAt: null }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "SERVICE_NOTICE_CREATED" }),
    );
  });

  it("rejects a past expiry date", async () => {
    await expect(
      createNotice(
        subject,
        { title: "Old notice", description: "Expired already", expiresAt: "2000-01-01" },
        meta,
      ),
    ).rejects.toMatchObject({ code: "INVALID_EXPIRY" });
  });

  it("updates an existing notice and audits it", async () => {
    await updateNotice(subject, noticeId, { title: "Updated title" }, meta);
    expect(adminRepository.updateNotice).toHaveBeenCalledWith({}, noticeId, { title: "Updated title" });
    expect(recordAudit).toHaveBeenCalledWith({}, expect.objectContaining({ action: "SERVICE_NOTICE_UPDATED" }));
  });

  it("returns 404 when updating a missing notice", async () => {
    vi.mocked(adminRepository.findNoticeById).mockResolvedValue(null);
    await expect(updateNotice(subject, noticeId, { title: "Nope" }, meta)).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("publishes an active notice and audits publication", async () => {
    await publishNotice(subject, noticeId, true, meta);
    expect(adminRepository.updateNotice).toHaveBeenCalledWith(
      {},
      noticeId,
      expect.objectContaining({ isPublished: true, publishedByUserId: "admin-1", publishedAt: expect.any(Date) }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "SERVICE_NOTICE_PUBLISHED" }),
    );
  });

  it("unpublishes a notice and keeps its publication history", async () => {
    vi.mocked(adminRepository.findNoticeById).mockResolvedValue({
      ...existingNotice,
      isPublished: true,
      publishedAt: new Date("2026-01-01T00:00:00Z"),
    } as never);

    await publishNotice(subject, noticeId, false, meta);

    expect(adminRepository.updateNotice).toHaveBeenCalledWith(
      {},
      noticeId,
      expect.objectContaining({ isPublished: false, publishedAt: expect.any(Date) }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ action: "SERVICE_NOTICE_UNPUBLISHED" }),
    );
  });

  it("refuses to publish an expired notice", async () => {
    vi.mocked(adminRepository.findNoticeById).mockResolvedValue({
      ...existingNotice,
      expiresAt: new Date("2000-01-01"),
    } as never);

    await expect(publishNotice(subject, noticeId, true, meta)).rejects.toMatchObject({
      code: "NOTICE_EXPIRED",
    });
  });

  it("paginates the administrative notice list", async () => {
    const result = await listNotices({ page: 2, pageSize: 10 });
    expect(adminRepository.listNotices).toHaveBeenCalledWith({}, 10, 10);
    expect(result.pagination).toEqual({ page: 2, pageSize: 10, total: 0, totalPages: 0 });
  });

  it("returns active notices from the repository", async () => {
    vi.mocked(adminRepository.listActiveNotices).mockResolvedValue([{ id: noticeId }] as never);
    await expect(listActiveNotices()).resolves.toEqual({ notices: [{ id: noticeId }] });
  });
});

describe("notice route protection", () => {
  const app = createApp();

  it.each([
    ["get", "/api/v1/notices"],
    ["get", "/api/v1/admin/notices"],
    ["post", "/api/v1/admin/notices"],
  ] as const)("rejects unauthenticated %s %s", async (method, path) => {
    const response = method === "get" ? await request(app).get(path) : await request(app).post(path);
    expect(response.status).toBe(401);
  });
});
