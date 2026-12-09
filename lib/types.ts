export type TaskRecord = {
  id: number
  title: string
  category: string
  priority: string
  dueAt: string | null
  scheduledDate: string | null
  estimatedMinutes: number
  completed: boolean
  completedAt: string | null
  createdAt: string
}

export type FocusRecord = {
  id: number
  goalMinutes: number
  taskId: number | null
  startedAt: string
  endedAt: string
  durationSeconds: number
  rewardCoins: number
  rewardGp: number
}

export type ActiveFocusRecord = {
  id: string
  taskId: number | null
  goalMinutes: number
  startedAt: string
  pausedAt: string | null
  pausedSeconds: number
}

export type WalletRecord = {
  coins: number
  weeklyGp: number
  lifetimeGp: number
  weekStart: string
  showOnLeaderboard: boolean
}

export type ProfilePreferences = {
  theme: 'light' | 'dark'
  avatarKey: string
  username: string
}

export type LeaderboardPeriod = 'weekly' | 'lifetime'

export type LeaderboardEntry = {
  rank: number
  name: string
  weeklyGp: number
  lifetimeGp: number
  avatarKey: string
  isCurrentUser: boolean
}

export type CommunityAttendanceStatus = 'joined' | 'completed' | 'left-early'

export type CommunitySessionRecord = {
  id: number
  title: string
  description: string
  startsAt: string
  durationMinutes: number
  rewardGp: number
  rewardCoins: number
  cancelled: boolean
  myAttendanceStatus: CommunityAttendanceStatus | null
  joinedAt: string | null
  lastSeenAt: string | null
  leftAt: string | null
}

export type CommunityParticipantRecord = {
  name: string
  status: CommunityAttendanceStatus
  joinedAt: string
  lastSeenAt: string
  leftAt: string | null
}

export type CommunitySessionInput = {
  title: string
  description: string
  startsAt: string
  durationMinutes: number
  rewardGp: number
  rewardCoins: number
}

export type Language = 'en' | 'uz' | 'ru'

export type Copy = {
  navHome: string
  navFocus: string
  navProgress: string
  navCommunity: string
  navProfile: string
  home: string
  focus: string
  progress: string
  community: string
  profile: string
  greeting: string
  goodMorning: string
  dashboardIntro: string
  today: string
  tasksToday: string
  focusTime: string
  done: string
  left: string
  addTask: string
  todayPlan: string
  seeAll: string
  noTasks: string
  addFirstTask: string
  focusCardTitle: string
  focusCardText: string
  startFocus: string
  growingPoints: string
  coins: string
  weeklyFocus: string
  completedTasks: string
  focusRoom: string
  focusSubhead: string
  focusGoal: string
  minutes: string
  start: string
  pause: string
  resume: string
  finish: string
  sessions: string
  noSessions: string
  progressTitle: string
  progressSubhead: string
  thisWeek: string
  thisMonth: string
  totalFocus: string
  completion: string
  activity: string
  noProgress: string
  communityTitle: string
  communitySubhead: string
  comingSoon: string
  communityNote: string
  privateByDefault: string
  profileTitle: string
  account: string
  settings: string
  signOut: string
  language: string
  taskTitle: string
  category: string
  priority: string
  dueDate: string
  estimate: string
  cancel: string
  saveTask: string
  high: string
  medium: string
  low: string
  study: string
  personal: string
  health: string
  work: string
  todayLabel: string
  tomorrow: string
  minutesShort: string
  hourShort: string
  weekDays: string[]
  taskSaved: string
  taskError: string
  sessionSaved: string
  name: string
  email: string
  focusGoalLabel: string
  signInToContinue: string
  yourDay: string
  ofYear: string
  balances: string
  openLeaderboard: string
  leaderboard: string
  coinsStay: string
  todayOverview: string
  taskUnit: string
  focusedToday: string
  keepYourPace: string
  clearPlan: string
  oneThing: string
  smallSteps: string
  deleteConfirm: string
  focusOnTask: string
  deleteTask: string
  paused: string
  inFocus: string
  readyWhenYouAre: string
  timeLeft: string
  currentTask: string
  focusWithoutTask: string
  completeToEarn: string
  saving: string
  reset: string
  resetConfirm: string
  autoCompleteNote: string
  aSmallReminder: string
  focusEncouragement: string
  todayFocus: string
  totalFocusTime: string
  completedSessions: string
  aDayAtATime: string
  reportPeriod: string
  daily: string
  weekly: string
  monthly: string
  earnedOnSelectedDay: string
  dailyReport: string
  weeklyReport: string
  monthlyReport: string
  lifetimeGpLabel: string
  planAhead: string
  previousMonth: string
  nextMonth: string
  scheduledTasks: string
  addTaskForDate: string
  scheduled: string
  noTasksForDate: string
  profileError: string
  notEnoughCoins: string
  yourProfile: string
  profileIntro: string
  yourAccount: string
  save: string
  editName: string
  personalSpace: string
  makeItYours: string
  avatarCollection: string
  avatarShopDescription: string
  avatarSprout: string
  avatarSun: string
  avatarCat: string
  avatarRabbit: string
  avatarBird: string
  avatarFlower: string
  avatarFish: string
  avatar: string
  selected: string
  chooseAvatar: string
  languageHint: string
  appearance: string
  darkTheme: string
  lightTheme: string
  weeklyLeaderboard: string
  leaderboardPrivacy: string
  profileNote: string
  signingOut: string
  taskPlaceholder: string
  makeSpace: string
  yourSpace: string
  mainNavigation: string
  notifications: string
  open: string
  closeNavigation: string
  openNavigation: string
  aNoteToSelf: string
  madeForYourPace: string
  yourProgressYourWay: string
  focusStartError: string
  focusUpdateError: string
  focusCompleteError: string
  leaderboardError: string
  weeklyResetHint: string
  loadingLeaderboard: string
  noLeaderboard: string
  you: string
  joinedLeaderboard: string
  joinLeaderboard: string
  leaderboardOptedIn: string
  leaderboardOptInHint: string
  close: string
  lineChart: string
  pieChart: string
  lifetime: string
  noNewMessages: string
  globalRanking: string
  topRanked: string
  morePlayers: string
  avatarCosmicCat: string
  chartType: string
  firstPlace: string
  lifetimeResetHint: string
  communityLiveTitle: string
  communityLiveSubhead: string
  upcomingSessions: string
  startsAt: string
  durationLabel: string
  rewardsLabel: string
  rewardGpLabel: string
  rewardCoinsLabel: string
  joinNow: string
  joinedSession: string
  joinWindowHint: string
  sessionStartingSoon: string
  activeSession: string
  leaveEarly: string
  leaveEarlyConfirm: string
  waitingForStart: string
  noScheduledSessions: string
  adminPanel: string
  createActivity: string
  editActivity: string
  cancelActivity: string
  sessionTitle: string
  sessionDescription: string
  dateAndTime: string
  durationMinutes: string
  saveActivity: string
  cancelActivityConfirm: string
  participants: string
  noParticipants: string
  attendanceCompleted: string
  attendanceLeftEarly: string
  generateDailySchedule: string
  dailyScheduleGenerated: string
  activityError: string
  sessionError: string
  earlyExitPenalty: string
  scheduledStatus: string
  joinOpenStatus: string
  inProgressStatus: string
  completedStatus: string
  cancelledStatus: string
  localTimeNote: string
  adminFirstAccount: string
  seeAttendance: string
  sessionCreated: string
  communitySessionSaved: string
  sessionCancelled: string
  scheduleWindow: string
  username: string
}
