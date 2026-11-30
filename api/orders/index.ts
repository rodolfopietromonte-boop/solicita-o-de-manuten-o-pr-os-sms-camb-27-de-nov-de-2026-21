import crypto from 'node:crypto';
import {
  clean,
  dateParts,
  getSupabaseClients,
  readOrders,
  sla,
  stamp,
  type ApiRequest,
  type ApiResponse,
} from '../_lib/supabase';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const { db } = getSupabaseClients();
  if (!db) {
    return res.status(503).json({
      error:
        'Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY na Vercel.',
    });
  }

  try {
    if (req.method === 'GET') {
      const q = clean(req.query?.q, 120).toLowerCase();
      const status = clean(req.query?.status, 40);
      const discipline = clean(req.query?.discipline, 40);
      let list = await readOrders(db);

      if (status && status !== 'all') {
        list = list.filter((o) => o.status === status);
      }
      if (discipline && discipline !== 'all') {
        list = list.filter((o) => o.discipline === discipline);
      }
      if (q) {
        list = list.filter((o) =>
          [
            o.protocol,
            o.unit,
            o.sectorLocation,
            o.requesterName,
            o.title,
            o.equipmentName,
            o.assetTag,
            o.serialNumber,
            o.manufacturer,
            o.model,
            o.buildingSpecialty,
          ].some((v) => String(v || '').toLowerCase().includes(q))
        );
      }
      return res.status(200).json({ orders: list });
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      const discipline =
        b.discipline === 'equipamento_medico'
          ? 'equipamento_medico'
          : 'predial';
      const unit = clean(b.unit, 160);
      const sectorLocation = clean(b.sectorLocation, 160);
      const requesterName = clean(b.requesterName, 140);
      const title = clean(b.title, 180);
      const description = clean(b.description, 3000);
      const allowed = ['Baixa', 'Normal', 'Alta', 'Emergência'];
      const priority = allowed.includes(b.priority) ? b.priority : 'Normal';

      if (!unit || !sectorLocation || !requesterName || !title || !description) {
        return res.status(400).json({
          error:
            'Preencha os campos obrigatórios: unidade, localização, solicitante, título resumido e descrição.',
        });
      }
      if (discipline === 'predial' && !clean(b.buildingSpecialty, 120)) {
        return res.status(400).json({
          error: 'Selecione a especialidade da manutenção predial.',
        });
      }
      if (
        discipline === 'equipamento_medico' &&
        (!clean(b.equipmentName, 160) || !clean(b.serviceType, 120))
      ) {
        return res.status(400).json({
          error:
            'Informe o equipamento médico e o tipo de serviço técnico solicitado.',
        });
      }

      const all = await readOrders(db);
      const p = dateParts();
      const year = p.year || String(new Date().getFullYear());
      const sequence =
        all.reduce(
          (max, order) =>
            Math.max(
              max,
              Number(
                order.protocol?.match(new RegExp(`^OS-${year}-(\\d+)$`))?.[1] ||
                  0
              )
            ),
          0
        ) + 1;
      const protocol = `OS-${year}-${String(sequence).padStart(4, '0')}`;
      const now = stamp();

      const order: Record<string, any> = {
        protocol,
        createdAt: now,
        updatedAt: now,
        slaTarget: sla(priority),
        status: 'Recebida',
        discipline,
        unit,
        sectorLocation,
        requesterName,
        requesterContact: clean(b.requesterContact, 120),
        localSupervisor: clean(b.localSupervisor, 140),
        buildingSpecialty:
          discipline === 'predial' ? clean(b.buildingSpecialty, 120) : undefined,
        interventionType:
          discipline === 'predial' ? clean(b.interventionType, 120) : undefined,
        operationalImpact:
          discipline === 'predial'
            ? clean(b.operationalImpact, 160)
            : undefined,
        referencePoint:
          discipline === 'predial' ? clean(b.referencePoint, 240) : undefined,
        equipmentCategory:
          discipline === 'equipamento_medico'
            ? clean(b.equipmentCategory, 120)
            : undefined,
        equipmentName:
          discipline === 'equipamento_medico'
            ? clean(b.equipmentName, 160)
            : undefined,
        serviceType:
          discipline === 'equipamento_medico'
            ? clean(b.serviceType, 120)
            : undefined,
        manufacturer:
          discipline === 'equipamento_medico'
            ? clean(b.manufacturer, 120)
            : undefined,
        model:
          discipline === 'equipamento_medico'
            ? clean(b.model, 120)
            : undefined,
        serialNumber:
          discipline === 'equipamento_medico'
            ? clean(b.serialNumber, 120)
            : undefined,
        assetTag:
          discipline === 'equipamento_medico'
            ? clean(b.assetTag, 120)
            : undefined,
        equipmentCondition:
          discipline === 'equipamento_medico'
            ? clean(b.equipmentCondition, 160)
            : undefined,
        hasBackupUnit:
          discipline === 'equipamento_medico'
            ? clean(b.hasBackupUnit, 40)
            : undefined,
        priority,
        title,
        description,
        accessNotes: clean(b.accessNotes, 300),
        assignedTechnician: 'Aguardando designação',
        timeline: [
          {
            id: `evt-${crypto.randomUUID()}`,
            at: now,
            status: 'Recebida',
            actor: requesterName,
            note: `Solicitação aberta via Central de Manutenção (${
              discipline === 'predial'
                ? 'Manutenção Predial'
                : 'Equipamentos Médicos'
            }).`,
          },
        ],
      };

      const { error } = await db
        .from('maintenance_orders')
        .insert({ protocol, payload: order });
      if (error) throw error;

      return res.status(201).json({ order });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (error) {
    console.error('[orders] request failed', error);
    return res
      .status(500)
      .json({ error: 'Falha ao processar as ordens de serviço.' });
  }
}
