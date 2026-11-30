import Login from '../pages/Login'
import RequireAuth from '../middleware/RequireAuth'
import { WBTDashboard } from '../components'
import ProfilePage from '../pages/ProfilePage'
import { ChatPage } from '../pages/ChatPage'
import ChangePasswordPage from '../pages/ChangePasswordPage'
import RfiLayout from '../layout/RfiLayout'
import EstimationPage from '../pages/EstimationPage'
import TaskPage from '../pages/TaskPage'
import ProjectPage from '../pages/ProjectPage'
import NotesPage from '../pages/NotesPage'
import VendorPage from '../pages/VendorPage'
import FabricatorPage from '../pages/FabricatorPage'
import RFQPage from '../pages/RFQPage'
import ConnectionPage from '../pages/ConnectionPage'
import invoicePage from '../pages/invoicePage'
import AccountPage from '../pages/AccountPage'
import TeamPage from '../pages/TeamPage'
import TeamReportPage from '../pages/TeamReportPage'
import CoTablePage from '../components/co/CoTablePage'
import SalesDashboard from '../components/sales/SalesDashboard'
import DesignerLandingDashboard from '../components/dashboard/DesignerLandingDashboard'
import App from '../App'
import CalendarLayout from '../layout/CalendarLayout'
import CommunicationLayout from '../layout/CommunicationLayout'
import LeaveReportPage from '../pages/LeaveReportPage'
import TeamLeaveRequestsPage from '../pages/TeamLeaveRequestsPage'
import PublicProposalPage from '../components/rfq/PublicProposalPage'
import ProposalPermissionTickets from '../components/rfq/ProposalPermissionTickets'

const routes = [
  { path: '/', Component: Login },
  { path: '/public/proposals/:token', Component: PublicProposalPage },
  { path: '/co-table', Component: CoTablePage },
  { path: '/change-password', Component: ChangePasswordPage },
  {
    Component: RequireAuth,
    children: [
      {
        path: '/dashboard',
        Component: App,
        children: [
          { path: '', Component: WBTDashboard },
          { path: 'profile', Component: ProfilePage },
          { path: 'tasks', Component: TaskPage },
          { path: 'estimation', Component: EstimationPage },
          { path: 'chats', Component: ChatPage },
          { path: 'rfi', Component: RfiLayout },
          { path: 'projects', Component: ProjectPage },
          { path: 'notes', Component: NotesPage },
          { path: 'vendor', Component: VendorPage },
          { path: 'calendar', Component: CalendarLayout },
          { path: 'communication-followup', Component: CommunicationLayout },
          { path: 'fabricator', Component: FabricatorPage },
          { path: 'rfq', Component: RFQPage },
          { path: 'permission-tickets', Component: ProposalPermissionTickets },
          { path: 'connection-designer', Component: ConnectionPage },
          { path: 'invoices', Component: invoicePage },
          { path: 'accounts', Component: AccountPage },
          { path: 'manage-team', Component: TeamPage },
          { path: 'team-reports', Component: TeamReportPage },
          { path: 'leave-report', Component: LeaveReportPage },
          { path: 'team-leave-requests', Component: TeamLeaveRequestsPage },
          { path: 'sales', Component: SalesDashboard },
          { path: 'designer', Component: DesignerLandingDashboard }
        ]
      }
    ]
  }
]
export default routes
