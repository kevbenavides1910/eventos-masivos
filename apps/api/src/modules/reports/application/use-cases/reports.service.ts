import { Injectable } from '@nestjs/common';
import { ApplicationStatus, EventStatus, OfficerStatus } from '@eventos-alfa/shared';
import * as ExcelJS from 'exceljs';
import PDFDocument = require('pdfkit');
import { PrismaService } from '../../../../infrastructure/prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard(orgId: string) {
    const [
      officersByStatus,
      eventsActive,
      applicationsPipeline,
      attendanceAgg,
    ] = await Promise.all([
      this.prisma.officerProfile.groupBy({
        by: ['status'],
        where: { organizationId: orgId, deletedAt: null },
        _count: true,
      }),
      this.prisma.event.count({
        where: { organizationId: orgId, deletedAt: null, status: EventStatus.ACTIVE },
      }),
      this.prisma.eventApplication.groupBy({
        by: ['status'],
        where: { event: { organizationId: orgId, deletedAt: null } },
        _count: true,
      }),
      this.prisma.eventApplication.groupBy({
        by: ['status'],
        where: {
          event: { organizationId: orgId, deletedAt: null },
          status: { in: [ApplicationStatus.ATTENDED, ApplicationStatus.NO_SHOW] },
        },
        _count: true,
      }),
    ]);

    const attended =
      attendanceAgg.find((a) => a.status === ApplicationStatus.ATTENDED)?._count ?? 0;
    const noShow =
      attendanceAgg.find((a) => a.status === ApplicationStatus.NO_SHOW)?._count ?? 0;
    const totalAttendance = attended + noShow;

    return {
      officersByStatus: Object.fromEntries(
        officersByStatus.map((r) => [r.status, r._count]),
      ) as Record<OfficerStatus, number>,
      eventsActive,
      applicationsPipeline: Object.fromEntries(
        applicationsPipeline.map((r) => [r.status, r._count]),
      ),
      attendanceRate: totalAttendance === 0 ? 0 : attended / totalAttendance,
      attendance: { attended, noShow },
    };
  }

  async export(
    orgId: string,
    format: 'csv' | 'excel' | 'pdf',
    type: 'officers' | 'events' | 'applications' = 'officers',
  ) {
    if (type === 'officers') {
      const rows = await this.prisma.officerProfile.findMany({
        where: { organizationId: orgId, deletedAt: null },
        orderBy: { fullName: 'asc' },
      });
      const headers = ['id', 'fullName', 'identification', 'email', 'phone', 'status', 'rating'];
      const data = rows.map((r) => [
        r.id,
        r.fullName,
        r.identification,
        r.email,
        r.phone,
        r.status,
        r.rating.toString(),
      ]);
      return this.render(format, 'officers', headers, data);
    }

    if (type === 'events') {
      const rows = await this.prisma.event.findMany({
        where: { organizationId: orgId, deletedAt: null },
        orderBy: { date: 'desc' },
      });
      const headers = ['id', 'name', 'date', 'status', 'requiredOfficers', 'paymentAmount'];
      const data = rows.map((r) => [
        r.id,
        r.name,
        r.date.toISOString().slice(0, 10),
        r.status,
        String(r.requiredOfficers),
        r.paymentAmount.toString(),
      ]);
      return this.render(format, 'events', headers, data);
    }

    const rows = await this.prisma.eventApplication.findMany({
      where: { event: { organizationId: orgId, deletedAt: null } },
      include: {
        officer: { select: { fullName: true, identification: true } },
        event: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 5000,
    });
    const headers = ['id', 'event', 'officer', 'identification', 'status', 'createdAt'];
    const data = rows.map((r) => [
      r.id,
      r.event.name,
      r.officer.fullName,
      r.officer.identification,
      r.status,
      r.createdAt.toISOString(),
    ]);
    return this.render(format, 'applications', headers, data);
  }

  private async render(
    format: 'csv' | 'excel' | 'pdf',
    sheetName: string,
    headers: string[],
    rows: string[][],
  ) {
    if (format === 'csv') {
      const lines = [headers.join(',')].concat(
        rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')),
      );
      return {
        contentType: 'text/csv',
        filename: `${sheetName}.csv`,
        buffer: Buffer.from(lines.join('\n'), 'utf8'),
      };
    }

    if (format === 'excel') {
      const wb = new ExcelJS.Workbook();
      const sheet = wb.addWorksheet(sheetName);
      sheet.addRow(headers);
      rows.forEach((r) => sheet.addRow(r));
      const buffer = Buffer.from(await wb.xlsx.writeBuffer());
      return {
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        filename: `${sheetName}.xlsx`,
        buffer,
      };
    }

    const doc = new PDFDocument({ margin: 40 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    const done = new Promise<Buffer>((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });
    doc.fontSize(16).text(`Reporte: ${sheetName}`, { underline: true });
    doc.moveDown();
    doc.fontSize(9).text(headers.join(' | '));
    doc.moveDown(0.5);
    for (const row of rows.slice(0, 200)) {
      doc.text(row.join(' | '));
    }
    doc.end();
    const buffer = await done;
    return {
      contentType: 'application/pdf',
      filename: `${sheetName}.pdf`,
      buffer,
    };
  }
}
