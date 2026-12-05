import { UserRole } from "../../../shared/types.js";

export interface DevPortalSeedAccount {
  id: string;
  username: string;
  email: string;
  name: string;
  password: string;
  role: UserRole;
  phone: string;
  city: string;
  address: string;
  badgeAr: string;
}

/**
 * Canonical development-only demo accounts representing ALL 7 real UserRole roles
 * defined in shared/types.ts. Used exclusively by server/services/bootstrapUsers.ts
 * and prisma/seed modules. Never imported into client production bundles.
 */
export const DEV_DEMO_ACCOUNTS: DevPortalSeedAccount[] = [
  {
    id: "seed-user-super-admin",
    username: "admin",
    email: "admin@azai.com",
    name: "الإدارة العليا — شركة AZAI",
    password: "Password123!",
    role: UserRole.SUPER_ADMIN,
    phone: "0599000001",
    city: "القدس",
    address: "شارع صلاح الدين، المقر الرئيسي، القدس",
    badgeAr: "المدير العام (SUPER_ADMIN)",
  },
  {
    id: "seed-user-admin",
    username: "manager",
    email: "manager@azai.com",
    name: "ليلى حسن منصور",
    password: "Password123!",
    role: UserRole.ADMIN,
    phone: "0599000006",
    city: "رام الله والبيرة",
    address: "حي الماصيون، رام الله",
    badgeAr: "مدير النظام (ADMIN)",
  },
  {
    id: "seed-user-designer",
    username: "designer",
    email: "designer@azai.com",
    name: "سلمى خالد أبو عيشة",
    password: "Password123!",
    role: UserRole.DESIGNER,
    phone: "0599000002",
    city: "رام الله والبيرة",
    address: "قسم التصميم والهوية البصرية، رام الله",
    badgeAr: "مصمم جرافيك (DESIGNER)",
  },
  {
    id: "seed-user-editor",
    username: "editor",
    email: "editor@azai.com",
    name: "طارق محمود الشوا",
    password: "Password123!",
    role: UserRole.VIDEO_EDITOR,
    phone: "0599000003",
    city: "نابلس",
    address: "استوديو الإنتاج المرئي والمونتاج، نابلس",
    badgeAr: "مختص المونتاج والريلز (VIDEO_EDITOR)",
  },
  {
    id: "seed-user-writer",
    username: "writer",
    email: "writer@azai.com",
    name: "هديل يوسف البرغوثي",
    password: "Password123!",
    role: UserRole.CONTENT_WRITER,
    phone: "0599000004",
    city: "بيت لحم",
    address: "قسم صناعة المحتوى الإبداعي، بيت لحم",
    badgeAr: "كاتب المحتوى (CONTENT_WRITER)",
  },
  {
    id: "seed-user-ads",
    username: "ads",
    email: "ads@azai.com",
    name: "رامي نضال الخطيب",
    password: "Password123!",
    role: UserRole.ADS_SPECIALIST,
    phone: "0599000005",
    city: "الخليل",
    address: "قسم إدارة الحملات والإعلانات الممولة، الخليل",
    badgeAr: "مختص الإعلانات الممولة (ADS_SPECIALIST)",
  },
  {
    id: "seed-user-client",
    username: "client",
    email: "client@azai.com",
    name: "نور الهدى طارق القواسمي",
    password: "Password123!",
    role: UserRole.CLIENT,
    phone: "0599112233",
    city: "رام الله والبيرة",
    address: "شارع الإرسال، رام الله",
    badgeAr: "عميل وطالب (CLIENT)",
  },
];

export interface AdditionalClientSeed {
  id: string;
  email: string;
  name: string;
  phone: string;
  city: string;
  address: string;
}

export const ADDITIONAL_CLIENT_SEEDS: AdditionalClientSeed[] = [
  {
    id: "seed-client-sara",
    email: "sara.client@azai.com",
    name: "سارة محمود الجعبري",
    phone: "0599223344",
    city: "رام الله والبيرة",
    address: "حي البالوع، البيرة",
  },
  {
    id: "seed-client-ahmad",
    email: "ahmad.client@azai.com",
    name: "أحمد سامي المصري",
    phone: "0599334455",
    city: "نابلس",
    address: "شارع فيصل، وسط المدينة، نابلس",
  },
  {
    id: "seed-client-dana",
    email: "dana.client@azai.com",
    name: "دانا وليد التميمي",
    phone: "0599445566",
    city: "الخليل",
    address: "شارع عين سارة، الخليل",
  },
  {
    id: "seed-client-mahmoud",
    email: "mahmoud.client@azai.com",
    name: "محمود إبراهيم عواد",
    phone: "0599556677",
    city: "بيت لحم",
    address: "شارع المهد، بيت لحم",
  },
  {
    id: "seed-client-reem",
    email: "reem.client@azai.com",
    name: "ريم عبد الله أبو شهاب",
    phone: "0599667788",
    city: "جنين",
    address: "حي البساتين، جنين",
  },
  {
    id: "seed-client-yazan",
    email: "yazan.client@azai.com",
    name: "يزن مازن حنني",
    phone: "0599778899",
    city: "طولكرم",
    address: "شارع باريس، طولكرم",
  },
];
