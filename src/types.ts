export type DayOfWeek = "Mo" | "Di" | "Mi" | "Do" | "Fr";

export type LessonStatus = "regular" | "cancelled" | "substituted" | "room_changed" | "exam";

export type GradeScale = "1-6" | "0-15";

export type TaskCategory = "homework" | "exam" | "short_test" | "presentation" | "project" | "other";

export type GradeType = "exam" | "short_test" | "oral" | "presentation" | "homework" | "custom";

export type ActiveTab =
  | "timetable"
  | "homework"
  | "grades"
  | "school_hub"
  | "ai"
  | "settings"
  | "admin"
  | "impressum"
  | "datenschutz";

export interface AuthUser {
  id: string;
  email: string;
  planType: "free" | "premium";
  role: "admin" | "user";
  banned: boolean;
  createdAt: string;
}

export interface UserConfig {
  planType: "free" | "premium";
  organizationName?: string;
  customLogoUrl?: string;
  primaryColor?: string;
  showWatermark?: boolean;
  liveSyncIntervalSeconds?: number;
  webhookUrl?: string;
  notifyOnSubstitutions?: boolean;
  gradeScale?: GradeScale;
}

export interface TimetableEntry {
  id: string;
  day: DayOfWeek;
  period: number;
  time: string;
  subject: string;
  teacher: string;
  room: string;
  targetClass: string;
  status: LessonStatus;
  color?: string;
  substituteTeacher?: string;
  substituteRoom?: string;
  note?: string;
}

export interface UserSubject {
  id: string;
  name: string;
  code?: string;
  color?: string;
  targetGrade?: number;
  oralRatio?: number;
  teacher?: string;
  room?: string;
}

export interface HomeworkItem {
  id: string;
  subject: string;
  title: string;
  description?: string;
  dueDate: string;
  targetClass?: string;
  category?: TaskCategory;
  priority: "low" | "medium" | "high";
  completed: boolean;
  createdAt: string;
}

export interface GradeEntry {
  id: string;
  subject: string;
  title: string;
  value: number;
  weight: number;
  type: GradeType;
  date?: string;
  note?: string;
  isPending?: boolean;
}

export interface RegisteredSchool {
  id: string;
  name: string;
  city: string;
  schoolType?: string;
  contactPerson?: string;
  email?: string;
  ownerId: string;
  createdAt: string;
}

export interface SchoolPlanTemplate {
  id: string;
  title: string;
  schoolId?: string;
  schoolName: string;
  schoolCity?: string;
  targetClass: string;
  uploadedBy?: string;
  ownerId: string;
  createdAt: string;
  description?: string;
  entriesCount: number;
  entries: TimetableEntry[];
}

export interface TimetableIssue {
  id: string;
  type: "collision_class" | "collision_room" | "collision_teacher" | "duplicate" | "gap" | "heavy_day";
  severity: "error" | "warning" | "info";
  day: DayOfWeek;
  period: number;
  title: string;
  description: string;
  affectedEntryIds: string[];
}

export interface TimetableAnalysisResult {
  score: number;
  totalLessons: number;
  issues: TimetableIssue[];
  stats: {
    daysWithLessons: number;
    gapsCount: number;
    collisionsCount: number;
    heavyDaysCount: number;
  };
}
