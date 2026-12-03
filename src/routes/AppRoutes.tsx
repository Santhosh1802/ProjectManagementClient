import { lazy, Suspense } from "react"
import { Route, Routes } from "react-router-dom"

import AppLoader from "@/components/common/AppLoader"
import PublicLayout from "@/components/layout/PublicLayout"
import AppLayout from "@/components/layout/AppLayout"
import RoleGuard from "@/components/layout/RoleGuard"
import { ROUTE_ROLES } from "@/config/routeAccess"

// Public pages
const HomePage = lazy(() => import("@/pages/public/HomePage"))
const LoginPage = lazy(() => import("@/pages/public/auth/LoginPage"))
const RegisterPage = lazy(() => import("@/pages/public/auth/RegisterPage"))
const ForgotPasswordPage = lazy(() => import("@/pages/public/auth/ForgotPasswordPage"))
const ResetPasswordPage = lazy(() => import("@/pages/public/auth/ResetPasswordPage"))
const VerifyEmailPage = lazy(() => import("@/pages/public/auth/VerifyEmailPage"))
const TermsOfService = lazy(() => import("@/pages/public/legal/TermsOfService"))
const Policies = lazy(() => import("@/pages/public/legal/Policies"))
const AcceptInvitationPage = lazy(() => import("@/pages/public/auth/AcceptInvitationPage"))
const PublicNotFoundPage = lazy(
  () => import("@/pages/public/PublicNotFoundPage")
)

// App pages
const Dashboard = lazy(() => import("@/pages/app/dashboard/Dashboard"))
const ReportsPage = lazy(() => import("@/pages/app/dashboard/ReportsPage"))
const ProfilePage = lazy(() => import("@/pages/app/users/ProfilePage"))
const ProjectPage = lazy(() => import("@/pages/app/projects/ProjectPage"))
const ProjectDetailsPage = lazy(() => import("@/pages/app/projects/ProjectDetailsPage"))
const ProjectMembersPage = lazy(() => import("@/pages/app/projects/ProjectMembersPage"))
const ProjectTasksPage = lazy(() => import("@/pages/app/projects/ProjectTasksPage"))
const UsersPage = lazy(() => import("@/pages/app/users/UsersPage"))
const UserDetailsPage = lazy(() => import("@/pages/app/users/UserDetailsPage"))
const CreateUserPage = lazy(() => import("@/pages/app/users/CreateUserPage"))
const CreateProjectPage = lazy(() => import("@/pages/app/projects/CreateProjectPage"))
const WorkflowRuleEditorPage = lazy(() => import("@/pages/app/projects/WorkflowRuleEditorPage"))
const TaskPage = lazy(() => import("@/pages/app/tasks/TaskPage"))
const CreateTaskPage = lazy(() => import("@/pages/app/tasks/CreateTaskPage"))
const TaskDetailsPage = lazy(() => import("@/pages/app/tasks/TaskDetailsPage"))
const TimesheetsPage = lazy(() => import("@/pages/app/tasks/TimesheetsPage"))
const OrganizationSettingsPage = lazy(() => import("@/pages/app/admin/OrganizationSettingsPage"))

const Settings = lazy(() => import("@/pages/app/admin/Settings"))
const NotificationsPage = lazy(() => import("@/pages/app/collaboration/NotificationsPage"))
const SuperAdminPage = lazy(() => import("@/pages/app/admin/SuperAdminPage"))
const WhiteboardPage = lazy(() => import("@/pages/app/collaboration/WhiteboardPage"))
const ChatPage = lazy(() => import("@/pages/app/collaboration/ChatPage"))
const MeetingsPage = lazy(() => import("@/pages/app/collaboration/MeetingsPage"))
const AppNotFoundPage = lazy(() => import("@/pages/app/AppNotFoundPage"))

export default function AppRoutes() {
  return (
    <Suspense fallback={<AppLoader message="Loading DevFlow..." />}>
      <Routes>
        {/* Public routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/invite/accept" element={<AcceptInvitationPage />} />
          <Route path="/terms" element={<TermsOfService />} />
          <Route path="/privacy" element={<Policies />} />
          <Route path="*" element={<PublicNotFoundPage />} />
        </Route>

        {/* Application routes */}
        <Route path="/app" element={<AppLayout />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="projects" element={<ProjectPage />} />
          <Route path="projects/create" element={<CreateProjectPage />} />
          <Route path="projects/:projectId" element={<ProjectDetailsPage />} />
          <Route
            path="projects/:projectId/rules/editor"
            element={<WorkflowRuleEditorPage />}
          />
          <Route
            path="projects/:projectId/members"
            element={<ProjectMembersPage />}
          />
          <Route
            path="projects/:projectId/tasks"
            element={<ProjectTasksPage />}
          />
          <Route path="tasks" element={<TaskPage />} />
          <Route path="tasks/create" element={<CreateTaskPage />} />
          <Route path="tasks/:taskId" element={<TaskDetailsPage />} />
          <Route path="timesheets" element={<TimesheetsPage />} />
          <Route path="organization/settings" element={<OrganizationSettingsPage />} />
          <Route element={<RoleGuard allowedRoles={ROUTE_ROLES.superAdmin} />}>
            <Route path="super-admin" element={<SuperAdminPage />} />
          </Route>
          <Route element={<RoleGuard allowedRoles={ROUTE_ROLES.userManagement} />}>
            <Route path="users" element={<UsersPage />} />
          </Route>

          <Route element={<RoleGuard allowedRoles={ROUTE_ROLES.userAdministration} />}>
            <Route path="users/create" element={<CreateUserPage />} />
            <Route path="users/:userId" element={<UserDetailsPage />} />
          </Route>
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="whiteboards" element={<WhiteboardPage />} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="meetings" element={<MeetingsPage />} />
          <Route path="meetings/:meetingId" element={<MeetingsPage />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<AppNotFoundPage />} />
        </Route>
        <Route path="/notifications" element={<AppLayout />}>
          <Route index element={<NotificationsPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
