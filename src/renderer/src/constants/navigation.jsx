import {
    LayoutDashboard,
    Hammer,
    PenTool,
    FileQuestion,
    Calculator,
    Briefcase,
    Receipt,
    Landmark,
    CheckSquare,
    Users,
    MessageCircle,
    UserCircle,
    DollarSign,
    Factory,
    FileText,
    Calendar,
    CalendarCheck,
    ShieldCheck
} from 'lucide-react'

export const navItems = [
    {
        label: 'Dashboard',
        to: '/dashboard',
        icon: <LayoutDashboard />,
        roles: [
            'admin',
            'operation_executive_trainee',
            'dept_manager',
            'estimator',
            'team_lead',
            'staff',
            'project_manager_officer',
            'connection_designer_engineer',
            'operation_executive',
            'deputy_manager',
            'department_manager',
            'project_manager',
            'client',
            'client_admin',
            'system_admin',
            'user',
            'estimation_head'
        ]
    },
    {
        label: 'Fabricator',
        to: 'fabricator',
        icon: <Hammer />,
        roles: [
            'admin',
            'project_manager_officer',
            'deputy_manager',
            'operation_executive',
            'system_admin',
            'user',
            'sales_manager',
            'sales'
        ]
    },
    {
        label: 'Connection Designer',
        to: 'connection-designer',
        icon: <PenTool />,
        roles: ['admin', 'operation_executive', 'department-manager', 'deputy_manager']
    },
    {
        label: 'Sales',
        to: 'sales',
        icon: <DollarSign />,
        roles: ['admin', 'sales', 'sales_manager', 'system-admin']
    },
    {
        label: 'RFQ',
        to: 'rfq',
        icon: <FileQuestion />,
        roles: [
            'admin',
            'sales_manager',
            'operation_executive',
            'project_manager_officer',
            'estimation_head',
            'deputy_manager',
            'client_admin',
            'client',
            'sales'
        ]
    },
    {
        label: 'Proposal Permission Tickets',
        to: 'permission-tickets',
        icon: <ShieldCheck />,
        roles: ['admin', 'deputy_manager', 'operation_executive']
    },
    {
        label: 'Estimations',
        to: 'estimation',
        icon: <Calculator />,
        roles: [
            'admin',
            'sales_manager',
            'estimation_head',
            'operation_executive_trainee',
            'operation_executive',
            'estimator',
            'deputy_manager',
            'user'
        ]
    },
    {
        label: 'Projects',
        to: 'projects',
        icon: <Briefcase />,
        roles: [
            'admin',
            'dept_manager',
            'deputy_manager',
            'estimation_head',
            'estimator',
            'operation_executive',
            'project_manager_officer',
            'operation_executive_trainee',
            'team_lead',
            'staff',
            'sales_manager',
            'client_admin',
            'connection_designer_engineer',
            'client',
            'project_manager',
            'user',
            'human_resource'
        ]
    },
    // {
    //     label: 'Team Reports',
    //     to: 'team-reports',
    //     icon: <FileSpreadsheet />,
    //     roles: [
    //         'admin',
    //         'dept_manager',
    //         'deputy_manager',
    //         'estimation_head',
    //         'operation_executive',
    //         'project_manager_officer',
    //         'team_lead',
    //         'sales_manager',
    //         'client_admin',
    //         'connection_designer_engineer',
    //         'client',
    //         'project_manager',
    //         'human_resource'
    //     ]
    // },
    {
        label: 'Invoices',
        to: 'invoices',
        icon: <Receipt />,
        roles: ['admin', 'project_manager_officer', 'client_admin', 'pmo', 'client']
    },
    {
        label: 'Meeting Calendar',
        to: 'calendar',
        icon: <Calendar />,
        roles: ['admin', 'pmo','operation_executive', 'dept_manager', 'deputy_manager']
    },
    {
        label: 'Communication Followup',
        to: 'communication-followup',
        icon: <MessageCircle />,
        roles: ['admin', 'deputy_manager', 'dept_manager','operation_executive']
    },
    {
        label: 'Notes',
        to: 'notes',
        icon: <FileText />,
        roles: [
            'admin',
            'staff',
            'team_lead',
            'dept_manager',
            'operation_executive',
            'deputy_manager',
            'project_manager',
            'client',
            'estimation_head',
            'system-admin',
            'user',
            'estimator',
            'sales'
        ]
    },

    {
        label: 'Tasks',
        to: 'tasks',
        icon: <CheckSquare />,
        roles: [
            'admin',
            'staff',
            'operation_executive',
            'operation_executive_trainee',
            'estimator',
            'dept_manager',
            'team_lead',
            'estimation_head',
            'deputy_manager',
            'project_manager',
            'user',
            'system-admin',
            'human_resource'
        ]
    },
    {
        label: 'Manage Team',
        to: 'manage-team',
        icon: <Users />,
        roles: [
            'admin',
            'human_resource',
            'dept_manager',
            'project-manager',
            'operation_executive',
            'operation_executive_trainee',
            'deputy_manager',
            'human-resource'
        ]
    },
    {
        label: 'Team Leave Requests',
        to: 'team-leave-requests',
        icon: <CalendarCheck />,
        roles: ['project_manager', 'team_lead', 'dept_manager', 'department_manager']
    },
    {
        label: 'Leave Report',
        to: 'leave-report',
        icon: <CalendarCheck />,
        roles: [
            'staff', 'admin', 'human_resource', 'deputy_manager',
            'project_manager', 'operation_executive', 'dept_manager',
            'department_manager', 'project_manager_officer'
        ]
    },
    {
        label: 'Vendor',
        to: 'vendor',
        icon: <Factory />,
        roles: ['admin', 'operation_executive', 'department-manager', 'deputy_manager']
    },
    {
        label: 'Chats',
        to: 'chats',
        icon: <MessageCircle />,
        roles: [
            'admin',
            'staff',
            'department_manager',
            'team_lead',
            'operation_executive',
            'project_manager_officer',
            'project_manager',
            'estimation_head',
            'deputy_manager',
            'user',
            'human-resource'
        ]
    },
    {
        label: 'Profile',
        to: 'profile',
        icon: <UserCircle />,
        roles: [
            'admin',
            'project_manager_officer',
            'user',
            'operation_executive_trainee',
            'estimation_head',
            'team_lead',
            'operation_executive',
            'staff',
            'client',
            'connection_designer_engineer',
            'estimator',
            'sales',
            'sales_manager',
            'dept_manager',
            'client_admin',
            'deputy_manager',
            'project_manager',
            'system_admin',
            'human_resource'
        ]
    }
]
