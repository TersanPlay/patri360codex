import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.generatedReport.deleteMany();
  await prisma.setting.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.inventoryItem.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.maintenanceFile.deleteMany();
  await prisma.maintenance.deleteMany();
  await prisma.transferRequest.deleteMany();
  await prisma.movement.deleteMany();
  await prisma.assetFile.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.department.deleteMany();
  await prisma.user.deleteMany();
  await prisma.tenant.deleteMany();

  const tenant = await prisma.tenant.create({
    data: {
      name: "Camara Municipal Modelo",
      document: "00.000.000/0001-00"
    }
  });

  const [adminHash, gestorHash, usuarioHash] = await Promise.all([
    bcrypt.hash("Admin123!", 10),
    bcrypt.hash("Gestor123!", 10),
    bcrypt.hash("Usuario123!", 10)
  ]);

  const admin = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      name: "Administrador Patri360",
      email: "admin@patri360.local",
      passwordHash: adminHash,
      role: "ADMIN",
      position: "Controle Patrimonial"
    }
  });

  const gestor = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      name: "Gestora de Patrimonio",
      email: "gestor@patri360.local",
      passwordHash: gestorHash,
      role: "GESTOR",
      position: "Gestao Administrativa"
    }
  });

  await prisma.user.create({
    data: {
      tenantId: tenant.id,
      name: "Usuario de Conferencia",
      email: "usuario@patri360.local",
      passwordHash: usuarioHash,
      role: "USUARIO",
      position: "Conferencia de Inventario"
    }
  });

  const departments = await Promise.all(
    [
      ["ADM", "Administracao Geral", "DEPARTAMENTO", "Ana Martins", "Bloco A - 1o pavimento"],
      ["GAB-01", "Gabinete da Presidencia", "GABINETE", "Carlos Vieira", "Bloco Nobre"],
      ["SALA-TI", "Sala de Tecnologia", "SALA", "Rita Araujo", "Anexo tecnico"],
      ["SET-COM", "Setor de Compras", "SETOR", "Marcos Lima", "Bloco A - Terreo"],
      ["ARQ", "Arquivo Legislativo", "DEPARTAMENTO", "Helena Nunes", "Subsolo climatizado"]
    ].map(([code, name, type, manager, location]) =>
      prisma.department.create({
        data: {
          tenantId: tenant.id,
          code,
          name,
          type,
          manager,
          location,
          description: `Unidade ${name.toLowerCase()} vinculada ao controle patrimonial.`
        }
      })
    )
  );

  const departmentByCode = new Map(departments.map((department) => [department.code, department]));

  const assets = await Promise.all(
    [
      {
        code: "PAT-2026-0001",
        name: "Notebook Dell Latitude",
        category: "Informatica",
        department: "SALA-TI",
        value: 6200,
        conservation: "OTIMO",
        serialNumber: "DL-9F21-BR",
        supplier: "Dell Brasil",
        location: "Bancada tecnica",
        brand: "Dell",
        model: "Latitude 5440",
        responsible: "Rita Araujo"
      },
      {
        code: "PAT-2026-0002",
        name: "Mesa executiva em L",
        category: "Mobiliario",
        department: "GAB-01",
        value: 2350,
        conservation: "BOM",
        serialNumber: "MOV-4421",
        supplier: "Moveis Institucionais",
        location: "Sala principal",
        brand: "Moveis Institucionais",
        model: "Executiva L 160",
        responsible: "Carlos Vieira"
      },
      {
        code: "PAT-2026-0003",
        name: "Projetor Epson PowerLite",
        category: "Audio e Video",
        department: "ADM",
        value: 4100,
        conservation: "REGULAR",
        serialNumber: "EP-7712",
        supplier: "TechGov",
        location: "Sala de reuniao",
        brand: "Epson",
        model: "PowerLite E20",
        responsible: "Ana Martins"
      },
      {
        code: "PAT-2026-0004",
        name: "Estante deslizante para arquivo",
        category: "Arquivo",
        department: "ARQ",
        value: 12800,
        conservation: "BOM",
        serialNumber: "ARQ-009",
        supplier: "Arquivo Forte",
        location: "Modulo 2",
        brand: "Arquivo Forte",
        model: "Deslizante AF-12",
        responsible: "Helena Nunes"
      },
      {
        code: "PAT-2026-0005",
        name: "Impressora multifuncional",
        category: "Informatica",
        department: "SET-COM",
        value: 3200,
        conservation: "BOM",
        serialNumber: "HP-GOV-404",
        supplier: "HP Parceiro Publico",
        location: "Balcao de atendimento",
        brand: "HP",
        model: "LaserJet Pro M428",
        responsible: "Marcos Lima"
      }
    ].map((item) =>
      prisma.asset.create({
        data: {
          tenantId: tenant.id,
          departmentId: departmentByCode.get(item.department)!.id,
          code: item.code,
          name: item.name,
          category: item.category,
          description: `${item.name} utilizado nas rotinas administrativas e inventarios fisicos.`,
          status: "ATIVO",
          conservation: item.conservation,
          value: item.value,
          acquisitionDate: new Date("2025-02-10T12:00:00.000Z"),
          serialNumber: item.serialNumber,
          supplier: item.supplier,
          location: item.location,
          brand: item.brand,
          model: item.model,
          responsible: item.responsible
        }
      })
    )
  );

  await Promise.all(
    assets.map((asset) =>
      prisma.movement.create({
        data: {
          assetId: asset.id,
          userId: admin.id,
          toDepartmentId: asset.departmentId,
          type: "CADASTRO",
          reason: "Carga inicial do sistema"
        }
      })
    )
  );

  await prisma.movement.create({
    data: {
      assetId: assets[2].id,
      userId: gestor.id,
      fromDepartmentId: departmentByCode.get("ADM")!.id,
      toDepartmentId: departmentByCode.get("SALA-TI")!.id,
      type: "TRANSFERENCIA",
      reason: "Uso temporario em apresentacao institucional",
      notes: "Registrar retorno apos manutencao preventiva."
    }
  });

  await prisma.transferRequest.create({
    data: {
      tenantId: tenant.id,
      assetId: assets[0].id,
      requestedById: gestor.id,
      fromDepartmentId: departmentByCode.get("SALA-TI")!.id,
      toDepartmentId: departmentByCode.get("ADM")!.id,
      reason: "Disponibilizacao para reuniao administrativa",
      notes: "Solicitacao seed aguardando aprovacao.",
      status: "PENDENTE"
    }
  });

  await prisma.maintenance.createMany({
    data: [
      {
        assetId: assets[2].id,
        type: "PREVENTIVA",
        urgency: "MEDIA",
        status: "EM_ANDAMENTO",
        cost: 450,
        dueDate: new Date("2026-06-12T12:00:00.000Z"),
        technician: "Equipe AV",
        description: "Limpeza optica, revisao de lampada e teste de conexoes."
      },
      {
        assetId: assets[4].id,
        type: "CORRETIVA",
        urgency: "ALTA",
        status: "ABERTA",
        cost: 300,
        dueDate: new Date("2026-05-30T12:00:00.000Z"),
        technician: "Suporte TI",
        description: "Falha intermitente no alimentador automatico."
      }
    ]
  });

  const inventory = await prisma.inventory.create({
    data: {
      tenantId: tenant.id,
      name: "Inventario Fisico 2026 - Sede Administrativa",
      status: "EM_ANDAMENTO",
      responsibleUserId: gestor.id,
      notes: "Conferencia inicial com foco nos setores de maior movimentacao.",
      items: {
        create: assets.map((asset, index) => ({
          assetId: asset.id,
          situation: index < 2 ? "LOCALIZADO" : "NAO_CONFERIDO",
          comment: index < 2 ? "Conferido por etiqueta QR." : undefined,
          operationalConditions:
            index === 0 ? JSON.stringify(["EM_USO", "FUNCIONANDO_NORMALMENTE", "USO_EXCLUSIVO"]) : undefined,
          physicalConditions:
            index === 0 ? JSON.stringify(["BOM_ESTADO", "ETIQUETA_ILEGIVEL"]) : undefined,
          administrativeConditions:
            index === 0 ? JSON.stringify(["LOCALIZADO_SETOR_CORRETO", "SEM_TERMO_RESPONSABILIDADE"]) : undefined,
          technicalComplements:
            index === 0 ? JSON.stringify(["ACESSORIOS_COMPLETOS", "PATRIMONIO_ATUALIZADO"]) : undefined,
          checkedAt: index < 2 ? new Date() : undefined
        }))
      }
    }
  });

  await prisma.generatedReport.createMany({
    data: [
      {
        tenantId: tenant.id,
        userId: admin.id,
        type: "assets",
        format: "PDF",
        filename: "assets-seed.pdf"
      },
      {
        tenantId: tenant.id,
        userId: gestor.id,
        type: "inventory",
        format: "CSV",
        filename: "inventory-seed.csv"
      }
    ]
  });

  await prisma.setting.createMany({
    data: [
      { tenantId: tenant.id, section: "perfil", key: "orgao", value: tenant.name },
      { tenantId: tenant.id, section: "notificacoes", key: "email", value: "ativo" },
      { tenantId: tenant.id, section: "notificacoes", key: "whatsapp", value: "ativo" },
      { tenantId: tenant.id, section: "notificacoes", key: "push", value: "ativo" },
      { tenantId: tenant.id, section: "seguranca", key: "sessaoHoras", value: "8" },
      { tenantId: tenant.id, section: "sistema", key: "etiquetaPadrao", value: "60mm" },
      { tenantId: tenant.id, section: "aparencia", key: "background", value: "#fdfdfd" }
    ]
  });

  await prisma.auditLog.create({
    data: {
      tenantId: tenant.id,
      userId: admin.id,
      action: "SEED",
      entity: "System",
      entityId: inventory.id,
      metadata: JSON.stringify({ assets: assets.length, departments: departments.length })
    }
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
    console.log("Seed Patrimonio360 concluido.");
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
