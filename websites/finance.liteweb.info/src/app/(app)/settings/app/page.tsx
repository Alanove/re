import QRCode from "qrcode";
import { revokeAppDeviceAction } from "@/app/actions/app-link";
import { ConnectAppPanel } from "@/vendor/family-finance/react/index.js";
import { issuePairingCode } from "@/lib/app-link";
import { prisma } from "@/lib/db";
import { requireMember } from "@/lib/session";

export default async function ConnectAppPage() {
  const { session, member } = await requireMember();
  const issued = await issuePairingCode({
    tenantId: member.household.tenantId,
    householdId: member.householdId,
    userId: session.user.id,
  });
  const qrSvg = await QRCode.toString(issued.payload, { type: "svg", margin: 1, width: 240 });
  const devices = await prisma.appDevice.findMany({
    where: { tenantId: member.household.tenantId, householdId: member.householdId, revokedAt: null },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="ff-screen">
      <ConnectAppPanel
        payload={issued.payload}
        qrSvg={qrSvg}
        expiresLabel={issued.expiresAt.toLocaleString()}
        devices={devices.map((device) => ({
          id: device.id,
          label: device.label,
          createdAt: device.createdAt.toLocaleString(),
        }))}
        revokeAction={revokeAppDeviceAction}
      />
    </div>
  );
}
