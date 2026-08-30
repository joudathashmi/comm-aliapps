/**
 * pages.config.js - Page routing configuration
 * 
 * This file is AUTO-GENERATED. Do not add imports or modify PAGES manually.
 * Pages are auto-registered when you create files in the ./pages/ folder.
 * 
 * THE ONLY EDITABLE VALUE: mainPage
 * This controls which page is the landing page (shown when users visit the app).
 * 
 * Example file structure:
 * 
 *   import HomePage from './pages/HomePage';
 *   import Dashboard from './pages/Dashboard';
 *   import Settings from './pages/Settings';
 *   
 *   export const PAGES = {
 *       "HomePage": HomePage,
 *       "Dashboard": Dashboard,
 *       "Settings": Settings,
 *   }
 *   
 *   export const pagesConfig = {
 *       mainPage: "HomePage",
 *       Pages: PAGES,
 *   };
 * 
 * Example with Layout (wraps all pages):
 *
 *   import Home from './pages/Home';
 *   import Settings from './pages/Settings';
 *   import __Layout from './Layout.jsx';
 *
 *   export const PAGES = {
 *       "Home": Home,
 *       "Settings": Settings,
 *   }
 *
 *   export const pagesConfig = {
 *       mainPage: "Home",
 *       Pages: PAGES,
 *       Layout: __Layout,
 *   };
 *
 * To change the main page from HomePage to Dashboard, use find_replace:
 *   Old: mainPage: "HomePage",
 *   New: mainPage: "Dashboard",
 *
 * The mainPage value must match a key in the PAGES object exactly.
 */
import ApprovalPolicyReport from './pages/ApprovalPolicyReport';
import ApprovalSettings from './pages/ApprovalSettings';
import BulkAddComment from './pages/BulkAddComment';
import BulkAssignTasks from './pages/BulkAssignTasks';
import BulkChangeDates from './pages/BulkChangeDates';
import BulkChangePriority from './pages/BulkChangePriority';
import BulkManageTags from './pages/BulkManageTags';
import BulkSetRecurrence from './pages/BulkSetRecurrence';
import BulkSetReminder from './pages/BulkSetReminder';
import Dashboard from './pages/Dashboard';
import DuplicateTask from './pages/DuplicateTask';
import EditBank from './pages/EditBank';
import EditDepartment from './pages/EditDepartment';
import EditPermissionGroup from './pages/EditPermissionGroup';
import EditRecurringRequest from './pages/EditRecurringRequest';
import EditRequest from './pages/EditRequest';
import EditTask from './pages/EditTask';
import EditUser from './pages/EditUser';
import Home from './pages/Home';
import ImportBanks from './pages/ImportBanks';
import ImportDepartments from './pages/ImportDepartments';
import ImportTasks from './pages/ImportTasks';
import NewBank from './pages/NewBank';
import NewDepartment from './pages/NewDepartment';
import NewRecurringRequest from './pages/NewRecurringRequest';
import NewRequest from './pages/NewRequest';
import NewTask from './pages/NewTask';
import Notifications from './pages/Notifications';
import RecurringRequests from './pages/RecurringRequests';
import RecurringTasks from './pages/RecurringTasks';
import RequestDetails from './pages/RequestDetails';
import Requests from './pages/Requests';
import RequestsReport from './pages/RequestsReport';
import SMSDiagnostics from './pages/SMSDiagnostics';
import Settings from './pages/Settings';
import Tasks from './pages/Tasks';
import TasksList from './pages/TasksList';
import TasksReport from './pages/TasksReport';
import __Layout from './Layout.jsx';


export const PAGES = {
    "ApprovalPolicyReport": ApprovalPolicyReport,
    "ApprovalSettings": ApprovalSettings,
    "BulkAddComment": BulkAddComment,
    "BulkAssignTasks": BulkAssignTasks,
    "BulkChangeDates": BulkChangeDates,
    "BulkChangePriority": BulkChangePriority,
    "BulkManageTags": BulkManageTags,
    "BulkSetRecurrence": BulkSetRecurrence,
    "BulkSetReminder": BulkSetReminder,
    "Dashboard": Dashboard,
    "DuplicateTask": DuplicateTask,
    "EditBank": EditBank,
    "EditDepartment": EditDepartment,
    "EditPermissionGroup": EditPermissionGroup,
    "EditRecurringRequest": EditRecurringRequest,
    "EditRequest": EditRequest,
    "EditTask": EditTask,
    "EditUser": EditUser,
    "Home": Home,
    "ImportBanks": ImportBanks,
    "ImportDepartments": ImportDepartments,
    "ImportTasks": ImportTasks,
    "NewBank": NewBank,
    "NewDepartment": NewDepartment,
    "NewRecurringRequest": NewRecurringRequest,
    "NewRequest": NewRequest,
    "NewTask": NewTask,
    "Notifications": Notifications,
    "RecurringRequests": RecurringRequests,
    "RecurringTasks": RecurringTasks,
    "RequestDetails": RequestDetails,
    "Requests": Requests,
    "RequestsReport": RequestsReport,
    "SMSDiagnostics": SMSDiagnostics,
    "Settings": Settings,
    "Tasks": Tasks,
    "TasksList": TasksList,
    "TasksReport": TasksReport,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: __Layout,
};