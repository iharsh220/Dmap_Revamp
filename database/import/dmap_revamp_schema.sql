-- DMap Revamp for MariaDB 11.4. Import into an empty selected database.

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;




CREATE TABLE `about_project` (
  `id` int(11) NOT NULL,
  `type` enum('output_devices','target_audience') NOT NULL,
  `category` varchar(100) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `activity` (
  `id` int(11) NOT NULL,
  `created_user_id` int(11) DEFAULT NULL,
  `division_id` int(11) NOT NULL,
  `visible_to` enum('MR','AM','RM','ZM','NSM','HO','ALL') NOT NULL,
  `activity_name` varchar(255) NOT NULL,
  `start_date` date DEFAULT NULL,
  `end_date` date DEFAULT NULL,
  `activity_link` varchar(500) DEFAULT NULL,
  `data_link` varchar(500) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `comment` text DEFAULT NULL,
  `activity_status` tinyint(4) NOT NULL DEFAULT 1 COMMENT '0 = Inactive, 1 = Active',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `change_issue_tasktype` (
  `id` int(11) NOT NULL,
  `task_id` int(11) NOT NULL,
  `change_issue_id` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `department` (
  `id` int(11) NOT NULL,
  `department_name` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `state` enum('active','inactive') DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `designation` (
  `id` int(11) NOT NULL,
  `designation_name` varchar(100) NOT NULL,
  `designation_category` varchar(50) NOT NULL,
  `state` enum('active','inactive') DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `designation_departments` (
  `id` int(11) NOT NULL,
  `designation_id` int(11) NOT NULL,
  `department_id` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `designation_jobroles` (
  `id` int(11) NOT NULL,
  `designation_id` int(11) NOT NULL,
  `jobrole_id` int(11) NOT NULL,
  `department_id` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `division` (
  `id` int(11) NOT NULL,
  `title` varchar(100) NOT NULL,
  `department_id` int(11) NOT NULL,
  `description` text DEFAULT NULL,
  `state` enum('active','inactive') DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `doctors` (
  `id` int(11) UNSIGNED NOT NULL,
  `dr_name` varchar(255) NOT NULL,
  `dr_pcode` varchar(255) DEFAULT NULL,
  `sap_code` varchar(100) DEFAULT NULL,
  `speciality` varchar(255) DEFAULT NULL,
  `prescriber_status` varchar(50) DEFAULT NULL,
  `division_id` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;



CREATE TABLE `feedbacks` (
  `id` int(11) NOT NULL,
  `task_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `rating_functionality` tinyint(4) NOT NULL COMMENT 'Rating for functionality and ease of use (1-5)',
  `rating_timeliness` tinyint(4) NOT NULL COMMENT 'Rating for timeliness of delivery (1-5)',
  `rating_communication` tinyint(4) NOT NULL COMMENT 'Rating for communication and responsiveness (1-5)',
  `recommendation_score` tinyint(4) NOT NULL COMMENT 'Likelihood to recommend (0-10)',
  `comments` text DEFAULT NULL COMMENT 'Optional feedback comments',
  `question` text DEFAULT NULL COMMENT 'Question or concern raised by the user regarding the task',
  `rating_functionality_comment` text DEFAULT NULL COMMENT 'Comment for functionality rating (required when rating < 4)',
  `rating_timeliness_comment` text DEFAULT NULL COMMENT 'Comment for timeliness rating (required when rating < 4)',
  `rating_communication_comment` text DEFAULT NULL COMMENT 'Comment for communication rating (required when rating < 4)',
  `is_deleted` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Soft delete flag - 0=active, 1=deleted',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `task_change_requests` (
  `id` int(11) NOT NULL,
  `issue_id` int(11) DEFAULT NULL COMMENT 'Self-referenced to parent issue_assignments (for issue-related changes)',
  `task_id` int(11) DEFAULT NULL COMMENT 'Linked to tasks table (for task-related changes)',
  `requested_by_user_id` int(11) NOT NULL COMMENT 'User who requested the change (requester)',
  `assignment_type` enum('new','mod') NOT NULL DEFAULT 'new' COMMENT 'new=first time, mod=modification',
  `version` varchar(10) NOT NULL DEFAULT 'V1' COMMENT 'Dynamic version - V1, V2, V3, etc.',
  `description` text DEFAULT NULL COMMENT 'Details about the issue/change requested',
  `deadline` date DEFAULT NULL COMMENT 'Deadline for the issue assignment',
  `intimate_team` tinyint(1) DEFAULT 0 COMMENT 'Flag to intimate team (0=no, 1=yes)',
  `intimate_client` tinyint(1) DEFAULT 0 COMMENT '0=not shared with client, 1=shared with client for review',
  `task_count` int(11) DEFAULT 0 COMMENT 'Count of tasks for this issue assignment',
  `start_date` date DEFAULT NULL COMMENT 'Start date for the issue assignment',
  `end_date` date DEFAULT NULL COMMENT 'End date for the issue assignment',
  `link` varchar(500) DEFAULT NULL COMMENT 'Link URL for the issue assignment',
  `status` enum('m_pending','u_pending','m_accepted','u_accepted','in_progress','completed','rejected','on_hold','cancelled') DEFAULT 'm_pending',
  `review` enum('pending','approved','change_request') DEFAULT 'pending' COMMENT 'Review status - pending, approved, or change_request',
  `review_stage` enum('not_started','manager_review','pm_review','change_requested','final_approved') DEFAULT 'not_started' COMMENT 'Review stage - not_started, manager_review, pm_review, change_requested, final_approved',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `shared_with_client_at` datetime DEFAULT NULL COMMENT 'Date when issue was shared with client for review',
  `no_of_options_provided` int(11) DEFAULT 0 COMMENT 'Number of options provided for content work',
  `no_of_words_written` int(11) DEFAULT 0 COMMENT 'Number of words written for content work',
  `options_submitted` int(11) DEFAULT 0 COMMENT 'Number of options submitted',
  `concept_work` tinyint(1) DEFAULT 0 COMMENT 'Concept work done - 0=no, 1=yes',
  `resize_work` tinyint(1) DEFAULT 0 COMMENT 'Resize work done - 0=no, 1=yes',
  `no_of_concepts` int(11) DEFAULT 0 COMMENT 'Number of concepts created',
  `duration_minutes` int(11) DEFAULT 0 COMMENT 'Duration in minutes',
  `duration_seconds` int(11) DEFAULT 0 COMMENT 'Duration in seconds',
  `product_shoot` tinyint(1) DEFAULT 0 COMMENT 'Product shoot done - 0=no, 1=yes',
  `no_of_products_shot` int(11) DEFAULT 0 COMMENT 'Number of products shot',
  `shoot_setup` tinyint(1) DEFAULT 0 COMMENT 'Shoot setup done - 0=no, 1=yes',
  `no_of_resize` int(11) DEFAULT 0 COMMENT 'Number of resize operations',
  `responsive_screen` tinyint(1) DEFAULT 0 COMMENT 'Responsive screen work done - 0=no, 1=yes',
  `no_of_responsive_screen` int(11) DEFAULT 0 COMMENT 'Number of responsive screens',
  `no_of_images_videos_audio` int(11) NOT NULL DEFAULT 0 COMMENT 'Count of uploaded images, videos and audio files',
  `comments` text DEFAULT NULL COMMENT 'Optional comments when submitting/completing an issue',
  `notification_alert` int(11) NOT NULL DEFAULT 0,
  `is_deleted` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Soft delete flag - 0=active, 1=deleted'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `change_request_types` (
  `id` int(11) NOT NULL,
  `issue_assignment_id` int(11) NOT NULL COMMENT 'Reference to issue_assignments table',
  `issue_register_id` int(11) NOT NULL COMMENT 'Reference to issue_register table (change_issue_type)',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `change_request_files` (
  `id` int(11) NOT NULL,
  `issue_user_assignment_id` int(11) NOT NULL COMMENT 'Linked to issue_user_assignments table',
  `document_name` varchar(255) NOT NULL,
  `document_path` varchar(500) NOT NULL,
  `document_type` varchar(255) DEFAULT NULL,
  `document_size` int(11) DEFAULT NULL,
  `version` varchar(10) NOT NULL DEFAULT 'V1' COMMENT 'Document version - V1, V2, V3, etc.',
  `status` enum('uploading','uploaded','failed') DEFAULT 'uploading',
  `review` enum('pending','approved','change_request') DEFAULT 'pending' COMMENT 'Document review status - pending, approved, or change_request',
  `intimate_client` tinyint(1) DEFAULT 0 COMMENT '0=not shared with client, 1=shared with client for review',
  `uploaded_at` timestamp NULL DEFAULT current_timestamp(),
  `uploaded_by` enum('user','pmt') DEFAULT 'user' COMMENT 'Who uploaded the document: user=team member, pmt=project manager/client'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `change_request_events` (
  `id` int(11) NOT NULL,
  `issue_assignment_id` int(11) NOT NULL,
  `task_id` int(11) DEFAULT NULL,
  `work_request_id` int(11) DEFAULT NULL,
  `parent_issue_id` int(11) DEFAULT NULL,
  `action` varchar(100) NOT NULL,
  `actor_id` int(11) DEFAULT NULL,
  `actor_type` varchar(50) DEFAULT NULL,
  `actor_name` varchar(255) DEFAULT NULL,
  `actor_email` varchar(255) DEFAULT NULL,
  `previous_status` varchar(50) DEFAULT NULL,
  `new_status` varchar(50) DEFAULT NULL,
  `previous_review` varchar(50) DEFAULT NULL,
  `new_review` varchar(50) DEFAULT NULL,
  `previous_review_stage` varchar(50) DEFAULT NULL,
  `new_review_stage` varchar(50) DEFAULT NULL,
  `previous_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`previous_data`)),
  `changes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`changes`)),
  `next_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`next_data`)),
  `comments` text DEFAULT NULL,
  `related_user_id` int(11) DEFAULT NULL,
  `related_user_name` varchar(255) DEFAULT NULL,
  `assigned_to_user_id` int(11) DEFAULT NULL,
  `assigned_to_user_name` varchar(255) DEFAULT NULL,
  `related_issue_id` int(11) DEFAULT NULL,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `issue_register` (
  `id` int(11) NOT NULL,
  `change_issue_type` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `quantification` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `change_request_assignees` (
  `id` int(11) NOT NULL,
  `issue_assignment_id` int(11) NOT NULL COMMENT 'Linked to issue_assignments table',
  `user_id` int(11) NOT NULL COMMENT 'User assigned to work on this issue',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `job_role` (
  `id` int(11) NOT NULL,
  `role_title` varchar(100) NOT NULL,
  `level` varchar(50) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `department_id` int(11) DEFAULT NULL,
  `state` enum('active','inactive') DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `leaves` (
  `id` int(11) NOT NULL,
  `from_date` date NOT NULL,
  `to_date` date NOT NULL,
  `user_id` int(11) NOT NULL,
  `leave_day_type` enum('Full day','Half day','Short Hours','WFH') NOT NULL DEFAULT 'Full day',
  `leave_type` enum('Unplanned','Planned') NOT NULL DEFAULT 'Unplanned',
  `status` enum('Inform','Not Inform') NOT NULL DEFAULT 'Inform',
  `leave_reason` enum('Emergency','Medical','Family Emergency','Feeling not well','Go Early','Personal','Hospitalized','WFH','Short Leave','Optional','Sick Leave','Going Early','Reached late','FWFH','RWFH') NOT NULL DEFAULT 'Feeling not well',
  `remark` text DEFAULT NULL,
  `checker_remark` text DEFAULT NULL,
  `day` varchar(20) DEFAULT NULL,
  `month` varchar(20) DEFAULT NULL,
  `year` int(11) DEFAULT NULL,
  `vertical` varchar(100) DEFAULT NULL,
  `days_count` decimal(4,1) DEFAULT 1.0,
  `reason` text DEFAULT NULL,
  `is_deleted` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Soft delete flag - 0=active, 1=deleted',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `leave_history` (
  `id` int(11) NOT NULL,
  `source_file` varchar(255) NOT NULL,
  `file_size` int(11) DEFAULT NULL,
  `file_type` varchar(20) DEFAULT NULL,
  `upload_job_id` varchar(100) DEFAULT NULL,
  `status` enum('success','failed','partial') NOT NULL DEFAULT 'success',
  `rows_processed` int(11) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `location` (
  `id` int(11) NOT NULL,
  `location_name` varchar(100) NOT NULL,
  `type` enum('HO','HQ','Field','Other') NOT NULL,
  `description` text DEFAULT NULL,
  `state` enum('active','inactive') DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `master_card` (
  `id` int(11) NOT NULL,
  `division_id` int(11) NOT NULL,
  `division_name` varchar(255) NOT NULL,
  `task_type_id` int(11) NOT NULL,
  `task_type_name` varchar(255) NOT NULL,
  `unit_basis` varchar(255) NOT NULL DEFAULT '' COMMENT 'Unit basis for the rate',
  `new_work_rate` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'New work rate',
  `changes_rate` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Changes rate',
  `concept_charge` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Concept charge',
  `ai_charges` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'AI charges',
  `no_of_resize_pages` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Number of resize pages',
  `last_moment` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Last moment charge',
  `financial_year` varchar(9) NOT NULL DEFAULT 'FY 25-26' COMMENT 'Financial year',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `master_card_history` (
  `id` int(11) NOT NULL,
  `source_file` varchar(255) NOT NULL COMMENT 'Uploaded file name',
  `file_size` int(11) NOT NULL COMMENT 'File size in bytes',
  `file_type` varchar(10) NOT NULL COMMENT 'File type: xlsx or csv',
  `upload_job_id` varchar(100) DEFAULT NULL COMMENT 'Job ID from SSE process',
  `uploaded_at` datetime NOT NULL DEFAULT current_timestamp(),
  `status` varchar(20) NOT NULL DEFAULT 'success' COMMENT 'Upload status: success or failed',
  `rows_processed` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `master_data_requests` (
  `id` int(11) NOT NULL,
  `requested_by` int(11) NOT NULL,
  `entity` varchar(40) NOT NULL,
  `action` enum('add','change','remove','other') NOT NULL DEFAULT 'other',
  `target_id` int(11) DEFAULT NULL,
  `target_label` varchar(255) DEFAULT NULL,
  `title` varchar(200) NOT NULL,
  `details` text DEFAULT NULL,
  `status` enum('pending','in_progress','done','rejected') NOT NULL DEFAULT 'pending',
  `admin_remark` text DEFAULT NULL,
  `resolved_by` int(11) DEFAULT NULL,
  `resolved_at` datetime DEFAULT NULL,
  `email_status` varchar(20) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `master_data_request_history` (
  `id` int(11) NOT NULL,
  `request_id` int(11) NOT NULL,
  `action` varchar(30) NOT NULL,
  `actor_id` int(11) DEFAULT NULL,
  `actor_name` varchar(255) DEFAULT NULL,
  `from_status` varchar(20) DEFAULT NULL,
  `to_status` varchar(20) DEFAULT NULL,
  `remark` text DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `pm_review_reminder_history` (
  `id` int(11) NOT NULL,
  `work_request_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `task_id` int(11) DEFAULT NULL,
  `issue_assignment_id` int(11) DEFAULT NULL,
  `reminder_type` varchar(50) NOT NULL DEFAULT 'pm_review_pending',
  `items_count` int(11) NOT NULL DEFAULT 0,
  `items_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`items_data`)),
  `email_status` varchar(50) NOT NULL DEFAULT 'sent',
  `sent_at` datetime NOT NULL DEFAULT current_timestamp(),
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `project_request_reference` (
  `id` int(11) NOT NULL,
  `project_id` int(11) NOT NULL,
  `request_id` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `project_type` (
  `id` int(11) NOT NULL,
  `project_type` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `quantification` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `request_division_reference` (
  `id` int(11) NOT NULL,
  `request_id` int(11) NOT NULL,
  `division_id` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `request_type` (
  `id` int(11) NOT NULL,
  `request_type` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `sales` (
  `id` int(11) NOT NULL,
  `emp_code` int(11) NOT NULL,
  `emp_name` varchar(100) NOT NULL,
  `level` varchar(50) DEFAULT NULL,
  `hq` varchar(100) DEFAULT NULL,
  `region` varchar(100) DEFAULT NULL,
  `zone` varchar(100) DEFAULT NULL,
  `division_id` int(11) DEFAULT NULL,
  `sap_code` int(11) NOT NULL,
  `am_sapcode` int(11) NOT NULL,
  `rm_sapcode` int(11) NOT NULL,
  `zm_sapcode` int(11) NOT NULL,
  `mobile_number` varchar(15) DEFAULT NULL,
  `email_id` varchar(100) NOT NULL,
  `user_type` enum('sales') DEFAULT 'sales',
  `email_verified_status` tinyint(1) DEFAULT 0,
  `password` varchar(255) DEFAULT NULL,
  `account_status` enum('pending','active','inactive','locked','rejected','vacant') DEFAULT 'pending',
  `last_login` datetime DEFAULT NULL,
  `login_attempts` int(11) DEFAULT 0,
  `lock_until` datetime DEFAULT NULL,
  `password_changed_at` datetime DEFAULT NULL,
  `password_expires_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `tasks` (
  `id` int(11) NOT NULL,
  `task_name` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `request_type_id` int(11) NOT NULL,
  `task_type_id` int(11) NOT NULL,
  `work_request_id` int(11) NOT NULL,
  `deadline` date DEFAULT NULL,
  `status` enum('draft','pending','accepted','assigned','in_progress','completed','rejected','deferred','cancelled') DEFAULT 'pending',
  `version` varchar(10) NOT NULL DEFAULT 'V1' COMMENT 'Task version',
  `assignment_type` enum('new','mod') NOT NULL DEFAULT 'new' COMMENT 'new=first time assignment, mod=modification request',
  `intimate_team` tinyint(1) DEFAULT 0,
  `intimate_client` tinyint(1) DEFAULT 0 COMMENT '0=not shared with client, 1=shared with client for review',
  `task_count` int(11) DEFAULT 0,
  `link` varchar(500) DEFAULT NULL,
  `start_date` date DEFAULT NULL,
  `end_date` date DEFAULT NULL,
  `review` enum('pending','approved','change_request') DEFAULT 'pending' COMMENT 'Review status - pending, approved, or change_request',
  `review_stage` enum('not_started','manager_review','pm_review','change_requested','final_approved') DEFAULT 'not_started' COMMENT 'Current review stage - not_started, manager_review, pm_review, change_requested, final_approved',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `shared_with_client_at` datetime DEFAULT NULL COMMENT 'Date when task was shared with client for review',
  `no_of_options_provided` int(11) DEFAULT 0 COMMENT 'Number of options provided for content work',
  `no_of_words_written` int(11) DEFAULT 0 COMMENT 'Number of words written for content work',
  `options_submitted` int(11) DEFAULT 0 COMMENT 'Number of options submitted',
  `concept_work` tinyint(1) DEFAULT 0 COMMENT 'Concept work done - 0=no, 1=yes',
  `resize_work` tinyint(1) DEFAULT 0 COMMENT 'Resize work done - 0=no, 1=yes',
  `no_of_concepts` int(11) DEFAULT 0 COMMENT 'Number of concepts created',
  `duration_minutes` int(11) DEFAULT 0 COMMENT 'Duration in minutes',
  `duration_seconds` int(11) DEFAULT 0 COMMENT 'Duration in seconds',
  `product_shoot` tinyint(1) DEFAULT 0 COMMENT 'Product shoot done - 0=no, 1=yes',
  `no_of_products_shot` int(11) DEFAULT 0 COMMENT 'Number of products shot',
  `shoot_setup` tinyint(1) DEFAULT 0 COMMENT 'Shoot setup done - 0=no, 1=yes',
  `no_of_resize` int(11) DEFAULT 0 COMMENT 'Number of resize operations',
  `responsive_screen` tinyint(1) DEFAULT 0 COMMENT 'Responsive screen work done - 0=no, 1=yes',
  `no_of_responsive_screen` int(11) DEFAULT 0 COMMENT 'Number of responsive screens',
  `no_of_images_videos_audio` int(11) NOT NULL DEFAULT 0 COMMENT 'Count of uploaded images, videos and audio files',
  `comments` text DEFAULT NULL COMMENT 'Optional comments when submitting/completing a task',
  `notification_alert` int(11) NOT NULL DEFAULT 0,
  `is_deleted` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Soft delete flag - 0=active, 1=deleted'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `task_assignments` (
  `id` int(11) NOT NULL,
  `task_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `task_dependencies` (
  `id` int(11) NOT NULL,
  `task_id` int(11) NOT NULL,
  `dependency_task_id` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;



CREATE TABLE `task_documents` (
  `id` int(11) NOT NULL,
  `task_assignment_id` int(11) NOT NULL,
  `document_name` varchar(255) NOT NULL,
  `document_path` varchar(500) NOT NULL,
  `document_type` varchar(255) DEFAULT NULL,
  `document_size` int(11) DEFAULT NULL,
  `version` varchar(10) DEFAULT 'V1',
  `status` enum('uploading','uploaded','failed') DEFAULT 'uploading',
  `review` enum('pending','approved','change_request') DEFAULT 'pending' COMMENT 'Document review status - pending, approved, or change_request',
  `intimate_client` tinyint(1) DEFAULT 0 COMMENT '0=not shared with client, 1=shared with client for review',
  `uploaded_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `task_history` (
  `id` int(11) NOT NULL,
  `task_id` int(11) NOT NULL,
  `work_request_id` int(11) DEFAULT NULL,
  `action` varchar(100) NOT NULL,
  `actor_id` int(11) DEFAULT NULL,
  `actor_type` varchar(50) DEFAULT NULL,
  `actor_name` varchar(255) DEFAULT NULL,
  `actor_email` varchar(255) DEFAULT NULL,
  `previous_status` varchar(50) DEFAULT NULL,
  `new_status` varchar(50) DEFAULT NULL,
  `previous_review` varchar(50) DEFAULT NULL,
  `new_review` varchar(50) DEFAULT NULL,
  `previous_review_stage` varchar(50) DEFAULT NULL,
  `new_review_stage` varchar(50) DEFAULT NULL,
  `previous_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`previous_data`)),
  `changes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`changes`)),
  `next_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`next_data`)),
  `comments` text DEFAULT NULL,
  `related_user_id` int(11) DEFAULT NULL,
  `related_user_name` varchar(255) DEFAULT NULL,
  `assigned_to_user_id` int(11) DEFAULT NULL,
  `assigned_to_user_name` varchar(255) DEFAULT NULL,
  `related_issue_id` int(11) DEFAULT NULL,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `task_project_reference` (
  `id` int(11) NOT NULL,
  `task_id` int(11) NOT NULL,
  `project_id` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `task_review_history` (
  `id` int(11) NOT NULL,
  `task_id` int(11) NOT NULL,
  `reviewer_id` int(11) NOT NULL,
  `reviewer_type` enum('manager','project_manager') NOT NULL COMMENT 'manager=creative manager, project_manager=requester',
  `action` enum('approved','change_request') NOT NULL COMMENT 'Review action taken',
  `comments` text DEFAULT NULL COMMENT 'Review comments or change request details',
  `previous_stage` varchar(50) DEFAULT NULL COMMENT 'Previous review stage',
  `new_stage` varchar(50) DEFAULT NULL COMMENT 'New review stage after action',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Tracks all task review actions for audit trail';





CREATE TABLE `task_type` (
  `id` int(11) NOT NULL,
  `task_type` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `quantification` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `name` varchar(100) DEFAULT NULL,
  `email` varchar(100) NOT NULL,
  `phone` varchar(15) DEFAULT NULL,
  `password` varchar(255) DEFAULT NULL,
  `department_id` int(11) DEFAULT NULL,
  `job_role_id` int(11) DEFAULT NULL,
  `location_id` int(11) DEFAULT NULL,
  `designation_id` int(11) DEFAULT NULL,
  `email_verified_status` tinyint(1) DEFAULT 0,
  `latest_verification_token` varchar(512) DEFAULT NULL,
  `account_status` enum('pending','active','inactive','locked','rejected','vacant') DEFAULT 'pending',
  `last_login` datetime DEFAULT NULL,
  `login_attempts` int(11) DEFAULT 0,
  `lock_until` datetime DEFAULT NULL,
  `password_changed_at` datetime DEFAULT NULL,
  `password_expires_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `user_divisions` (
  `id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `division_id` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `weekly_report_states` (
  `id` int(11) NOT NULL,
  `division_id` int(11) NOT NULL,
  `state` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `updated_by` int(11) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `work_medium` (
  `id` int(11) NOT NULL,
  `type` varchar(100) NOT NULL,
  `category` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `division_id` int(11) NOT NULL,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;



CREATE TABLE `work_reports` (
  `id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `division_id` int(11) NOT NULL,
  `vertical` varchar(100) NOT NULL,
  `employee_name` varchar(100) NOT NULL,
  `work_name` text NOT NULL,
  `work_type` varchar(100) NOT NULL,
  `task_type_id` int(11) NOT NULL,
  `task_type` varchar(100) NOT NULL,
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `no_of_work` int(11) NOT NULL,
  `status` enum('Completed','Upcoming','Ongoing') NOT NULL,
  `remark` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `project_requests` (
  `id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `project_name` varchar(255) NOT NULL,
  `brand` varchar(100) DEFAULT NULL,
  `request_type_id` int(11) NOT NULL,
  `project_id` int(11) DEFAULT NULL,
  `description` text NOT NULL,
  `about_project` text DEFAULT NULL,
  `priority` enum('low','medium','high','critical') DEFAULT 'medium',
  `status` enum('draft','pending','accepted','assigned','in_progress','completed','rejected','deferred','cancelled') DEFAULT 'pending',
  `requested_at` datetime DEFAULT NULL,
  `remarks` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `notification_alert` int(11) NOT NULL DEFAULT 0,
  `is_deleted` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Soft delete flag - 0=active, 1=deleted'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `project_request_deferrals` (
  `id` int(11) NOT NULL,
  `work_request_id` int(11) NOT NULL,
  `manager_id` int(11) NOT NULL,
  `reason` enum('insufficient_details','incorrect_request_type') NOT NULL,
  `message` text DEFAULT NULL,
  `old_request_type_id` int(11) DEFAULT NULL,
  `new_request_type_id` int(11) DEFAULT NULL,
  `old_project_type_id` int(11) DEFAULT NULL,
  `new_project_type_id` int(11) DEFAULT NULL,
  `deferred_at` datetime NOT NULL DEFAULT current_timestamp(),
  `client_resubmitted_at` datetime DEFAULT NULL,
  `resubmitted_by_user_id` int(11) DEFAULT NULL,
  `resubmission_count` int(11) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `project_request_files` (
  `id` int(11) NOT NULL,
  `work_request_id` int(11) NOT NULL,
  `document_name` varchar(255) NOT NULL,
  `document_path` varchar(500) NOT NULL,
  `document_type` varchar(255) DEFAULT NULL,
  `document_size` int(11) DEFAULT NULL,
  `status` enum('uploading','uploaded','failed') DEFAULT 'uploading',
  `uploaded_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `project_request_events` (
  `id` int(11) NOT NULL,
  `work_request_id` int(11) NOT NULL,
  `action` varchar(100) NOT NULL,
  `actor_id` int(11) DEFAULT NULL,
  `actor_type` varchar(50) DEFAULT NULL,
  `actor_name` varchar(255) DEFAULT NULL,
  `actor_email` varchar(255) DEFAULT NULL,
  `previous_status` varchar(50) DEFAULT NULL,
  `new_status` varchar(50) DEFAULT NULL,
  `previous_review` varchar(50) DEFAULT NULL,
  `new_review` varchar(50) DEFAULT NULL,
  `previous_review_stage` varchar(50) DEFAULT NULL,
  `new_review_stage` varchar(50) DEFAULT NULL,
  `previous_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`previous_data`)),
  `changes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`changes`)),
  `next_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`next_data`)),
  `comments` text DEFAULT NULL,
  `related_user_id` int(11) DEFAULT NULL,
  `related_user_name` varchar(255) DEFAULT NULL,
  `related_manager_id` int(11) DEFAULT NULL,
  `related_task_id` int(11) DEFAULT NULL,
  `related_issue_id` int(11) DEFAULT NULL,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;





CREATE TABLE `project_request_managers` (
  `id` int(11) NOT NULL,
  `work_request_id` int(11) NOT NULL,
  `manager_id` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;




ALTER TABLE `about_project`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `activity`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_activity_division` (`division_id`);

ALTER TABLE `change_issue_tasktype`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_issue_reference` (`change_issue_id`),
  ADD KEY `fk_task_reference` (`task_id`);

ALTER TABLE `department`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `designation`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `designation_departments`
  ADD PRIMARY KEY (`id`),
  ADD KEY `designation_departments_ibfk_1` (`designation_id`),
  ADD KEY `designation_departments_ibfk_2` (`department_id`);

ALTER TABLE `designation_jobroles`
  ADD PRIMARY KEY (`id`),
  ADD KEY `designation_jobroles_ibfk_1` (`designation_id`),
  ADD KEY `designation_jobroles_ibfk_2` (`jobrole_id`),
  ADD KEY `fk_jobroles_department` (`department_id`);

ALTER TABLE `division`
  ADD PRIMARY KEY (`id`),
  ADD KEY `division_ibfk_1` (`department_id`);

ALTER TABLE `doctors`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_division_id` (`division_id`);

ALTER TABLE `feedbacks`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_feedbacks_task_id` (`task_id`),
  ADD KEY `idx_feedbacks_user_id` (`user_id`),
  ADD KEY `idx_feedbacks_is_deleted` (`is_deleted`);

ALTER TABLE `task_change_requests`
  ADD PRIMARY KEY (`id`),
  ADD KEY `issue_assignments_ibfk_1` (`task_id`),
  ADD KEY `issue_assignments_ibfk_2` (`requested_by_user_id`),
  ADD KEY `idx_issue_assignments_notification_alert` (`notification_alert`),
  ADD KEY `idx_issue_assignments_task_deleted` (`task_id`,`is_deleted`),
  ADD KEY `idx_issue_assignments_parent` (`issue_id`),
  ADD KEY `idx_issue_assignments_status_deleted` (`status`,`is_deleted`);

ALTER TABLE `change_request_types`
  ADD PRIMARY KEY (`id`),
  ADD KEY `issue_assignment_types_ibfk_1` (`issue_assignment_id`),
  ADD KEY `issue_assignment_types_ibfk_2` (`issue_register_id`);

ALTER TABLE `change_request_files`
  ADD PRIMARY KEY (`id`),
  ADD KEY `issue_documents_ibfk_1` (`issue_user_assignment_id`);

ALTER TABLE `change_request_events`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_issue_history_issue_assignment_id` (`issue_assignment_id`),
  ADD KEY `idx_issue_history_task_id` (`task_id`),
  ADD KEY `idx_issue_history_work_request_id` (`work_request_id`),
  ADD KEY `idx_issue_history_actor_id` (`actor_id`),
  ADD KEY `idx_issue_history_created_at` (`created_at`),
  ADD KEY `idx_issue_history_related_user_id` (`related_user_id`),
  ADD KEY `idx_issue_history_assigned_to_user_id` (`assigned_to_user_id`),
  ADD KEY `fk_issue_history_parent_issue_id` (`parent_issue_id`),
  ADD KEY `fk_issue_history_related_issue_id` (`related_issue_id`),
  ADD KEY `idx_issue_history_issue_action_created` (`issue_assignment_id`,`action`,`created_at`),
  ADD KEY `idx_issue_history_task_action` (`task_id`,`action`);

ALTER TABLE `issue_register`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `change_request_assignees`
  ADD PRIMARY KEY (`id`),
  ADD KEY `issue_user_assignments_ibfk_1` (`issue_assignment_id`),
  ADD KEY `issue_user_assignments_ibfk_2` (`user_id`),
  ADD KEY `idx_iua_issue_user` (`issue_assignment_id`,`user_id`),
  ADD KEY `idx_iua_user_issue` (`user_id`,`issue_assignment_id`);

ALTER TABLE `job_role`
  ADD PRIMARY KEY (`id`),
  ADD KEY `job_role_ibfk_1` (`department_id`);

ALTER TABLE `leaves`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_leaves_from_date` (`from_date`),
  ADD KEY `idx_leaves_to_date` (`to_date`),
  ADD KEY `idx_leaves_user_id` (`user_id`),
  ADD KEY `idx_leaves_vertical` (`vertical`),
  ADD KEY `idx_leaves_is_deleted` (`is_deleted`),
  ADD KEY `idx_leaves_year_month` (`year`,`month`);

ALTER TABLE `leave_history`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_leave_history_created_at` (`created_at`),
  ADD KEY `idx_leave_history_upload_job_id` (`upload_job_id`);

ALTER TABLE `location`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `master_card`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_master_card_division_id` (`division_id`),
  ADD KEY `idx_master_card_task_type_id` (`task_type_id`),
  ADD KEY `idx_master_card_financial_year` (`financial_year`);

ALTER TABLE `master_card_history`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_history_upload_time` (`uploaded_at`),
  ADD KEY `idx_history_job_id` (`upload_job_id`);

ALTER TABLE `master_data_requests`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_mdr_status` (`status`,`id`),
  ADD KEY `idx_mdr_requested_by` (`requested_by`,`id`),
  ADD KEY `fk_mdr_resolved_by` (`resolved_by`);

ALTER TABLE `master_data_request_history`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_mdrh_request` (`request_id`,`id`);

ALTER TABLE `pm_review_reminder_history`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_pm_review_reminder_work_request_id` (`work_request_id`),
  ADD KEY `idx_pm_review_reminder_user_id` (`user_id`),
  ADD KEY `idx_pm_review_reminder_task_id` (`task_id`),
  ADD KEY `idx_pm_review_reminder_issue_assignment_id` (`issue_assignment_id`),
  ADD KEY `idx_pm_review_reminder_sent_at` (`sent_at`);

ALTER TABLE `project_request_reference`
  ADD PRIMARY KEY (`id`),
  ADD KEY `project_request_reference_ibfk_1` (`project_id`),
  ADD KEY `project_request_reference_ibfk_2` (`request_id`);

ALTER TABLE `project_type`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `request_division_reference`
  ADD PRIMARY KEY (`id`),
  ADD KEY `request_division_reference_ibfk_1` (`request_id`),
  ADD KEY `request_division_reference_ibfk_2` (`division_id`);

ALTER TABLE `request_type`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `sales`
  ADD PRIMARY KEY (`id`),
  ADD KEY `sales_ibfk_1` (`division_id`);

ALTER TABLE `tasks`
  ADD PRIMARY KEY (`id`),
  ADD KEY `tasks_ibfk_2` (`task_type_id`),
  ADD KEY `tasks_ibfk_3` (`work_request_id`),
  ADD KEY `tasks_ibfk_4` (`request_type_id`),
  ADD KEY `idx_tasks_notification_alert` (`notification_alert`),
  ADD KEY `id` (`id`),
  ADD KEY `idx_tasks_work_request_deleted` (`work_request_id`,`is_deleted`),
  ADD KEY `idx_tasks_status_deleted_start` (`status`,`is_deleted`,`start_date`);

ALTER TABLE `task_assignments`
  ADD PRIMARY KEY (`id`),
  ADD KEY `task_assignments_ibfk_1` (`task_id`),
  ADD KEY `task_assignments_ibfk_2` (`user_id`),
  ADD KEY `idx_task_assignments_task_user` (`task_id`,`user_id`),
  ADD KEY `idx_task_assignments_user_task` (`user_id`,`task_id`);

ALTER TABLE `task_dependencies`
  ADD PRIMARY KEY (`id`),
  ADD KEY `task_dependencies_ibfk_1` (`task_id`),
  ADD KEY `task_dependencies_ibfk_2` (`dependency_task_id`);

ALTER TABLE `task_documents`
  ADD PRIMARY KEY (`id`),
  ADD KEY `task_documents_ibfk_1` (`task_assignment_id`),
  ADD KEY `idx_task_documents_assignment` (`task_assignment_id`,`status`);

ALTER TABLE `task_history`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_task_history_task_id` (`task_id`),
  ADD KEY `idx_task_history_work_request_id` (`work_request_id`),
  ADD KEY `idx_task_history_actor_id` (`actor_id`),
  ADD KEY `idx_task_history_created_at` (`created_at`),
  ADD KEY `idx_task_history_related_user_id` (`related_user_id`),
  ADD KEY `idx_task_history_assigned_to_user_id` (`assigned_to_user_id`),
  ADD KEY `fk_task_history_related_issue_id` (`related_issue_id`),
  ADD KEY `idx_task_history_task_action_created` (`task_id`,`action`,`created_at`);

ALTER TABLE `task_project_reference`
  ADD PRIMARY KEY (`id`),
  ADD KEY `task_project_reference_ibfk_1` (`task_id`),
  ADD KEY `project_id` (`project_id`);

ALTER TABLE `task_review_history`
  ADD PRIMARY KEY (`id`),
  ADD KEY `task_review_history_reviewer` (`reviewer_id`),
  ADD KEY `fk_task_history_relation` (`task_id`);

ALTER TABLE `task_type`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD KEY `users_ibfk_1` (`designation_id`),
  ADD KEY `users_department` (`department_id`),
  ADD KEY `users_localtion` (`job_role_id`),
  ADD KEY `users_location` (`location_id`);

ALTER TABLE `user_divisions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `user_divisions_ibfk_1` (`user_id`),
  ADD KEY `user_divisions_ibfk_2` (`division_id`),
  ADD KEY `idx_user_divisions_user_division` (`user_id`,`division_id`),
  ADD KEY `idx_user_divisions_division_user` (`division_id`,`user_id`);

ALTER TABLE `weekly_report_states`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_weekly_report_states_division` (`division_id`);

ALTER TABLE `work_medium`
  ADD PRIMARY KEY (`id`),
  ADD KEY `division_id` (`division_id`);

ALTER TABLE `work_reports`
  ADD PRIMARY KEY (`id`),
  ADD KEY `work_reports_owner` (`user_id`,`id`),
  ADD KEY `work_reports_division` (`division_id`,`id`),
  ADD KEY `work_reports_dates` (`start_date`,`end_date`),
  ADD KEY `fk_work_reports_task_type` (`task_type_id`);

ALTER TABLE `project_requests`
  ADD PRIMARY KEY (`id`),
  ADD KEY `work_requests_ibfk_1` (`user_id`),
  ADD KEY `work_requests_ibfk_2` (`request_type_id`),
  ADD KEY `work_requests_ibfk_3` (`project_id`),
  ADD KEY `idx_work_requests_notification_alert` (`notification_alert`),
  ADD KEY `idx_work_requests_deleted_status` (`is_deleted`,`status`);

ALTER TABLE `project_request_deferrals`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_work_request_deferrals_work_request_id` (`work_request_id`),
  ADD KEY `idx_work_request_deferrals_manager_id` (`manager_id`),
  ADD KEY `idx_work_request_deferrals_resubmitted_by_user_id` (`resubmitted_by_user_id`);

ALTER TABLE `project_request_files`
  ADD PRIMARY KEY (`id`),
  ADD KEY `work_request_documents_ibfk_1` (`work_request_id`);

ALTER TABLE `project_request_events`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_work_request_history_work_request_id` (`work_request_id`),
  ADD KEY `idx_work_request_history_actor_id` (`actor_id`),
  ADD KEY `idx_work_request_history_created_at` (`created_at`),
  ADD KEY `idx_work_request_history_related_user_id` (`related_user_id`),
  ADD KEY `idx_work_request_history_related_manager_id` (`related_manager_id`),
  ADD KEY `fk_work_request_history_related_task_id` (`related_task_id`),
  ADD KEY `fk_work_request_history_related_issue_id` (`related_issue_id`);

ALTER TABLE `project_request_managers`
  ADD PRIMARY KEY (`id`),
  ADD KEY `work_request_managers_ibfk_1` (`work_request_id`),
  ADD KEY `work_request_managers_ibfk_2` (`manager_id`),
  ADD KEY `idx_wrm_manager_request` (`manager_id`,`work_request_id`),
  ADD KEY `idx_wrm_request_manager` (`work_request_id`,`manager_id`);


ALTER TABLE `about_project`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11;

ALTER TABLE `activity`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

ALTER TABLE `change_issue_tasktype`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1497;

ALTER TABLE `department`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

ALTER TABLE `designation`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=24;

ALTER TABLE `designation_departments`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=72;

ALTER TABLE `designation_jobroles`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=72;

ALTER TABLE `division`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=43;

ALTER TABLE `doctors`
  MODIFY `id` int(11) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `feedbacks`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=415;

ALTER TABLE `task_change_requests`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1882;

ALTER TABLE `change_request_types`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2437;

ALTER TABLE `change_request_files`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2505;

ALTER TABLE `change_request_events`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11855;

ALTER TABLE `issue_register`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=29;

ALTER TABLE `change_request_assignees`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1988;

ALTER TABLE `job_role`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=23;

ALTER TABLE `leaves`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=699;

ALTER TABLE `leave_history`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

ALTER TABLE `location`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

ALTER TABLE `master_card`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=102;

ALTER TABLE `master_card_history`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

ALTER TABLE `master_data_requests`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

ALTER TABLE `master_data_request_history`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

ALTER TABLE `pm_review_reminder_history`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=17190;

ALTER TABLE `project_request_reference`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=65;

ALTER TABLE `project_type`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=33;

ALTER TABLE `request_division_reference`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11;

ALTER TABLE `request_type`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

ALTER TABLE `sales`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

ALTER TABLE `tasks`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3806;

ALTER TABLE `task_assignments`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4542;

ALTER TABLE `task_dependencies`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=23;

ALTER TABLE `task_documents`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5031;

ALTER TABLE `task_history`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12797;

ALTER TABLE `task_project_reference`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=313;

ALTER TABLE `task_review_history`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8139;

ALTER TABLE `task_type`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=103;

ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=254;

ALTER TABLE `user_divisions`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=243;

ALTER TABLE `weekly_report_states`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

ALTER TABLE `work_medium`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `work_reports`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

ALTER TABLE `project_requests`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3048;

ALTER TABLE `project_request_deferrals`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=64;

ALTER TABLE `project_request_files`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2359;

ALTER TABLE `project_request_events`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9374;

ALTER TABLE `project_request_managers`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3523;


ALTER TABLE `activity`
  ADD CONSTRAINT `fk_activity_division` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON UPDATE CASCADE;

ALTER TABLE `change_issue_tasktype`
  ADD CONSTRAINT `fk_issue_reference` FOREIGN KEY (`change_issue_id`) REFERENCES `issue_register` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_task_reference` FOREIGN KEY (`task_id`) REFERENCES `task_type` (`id`) ON DELETE CASCADE;

ALTER TABLE `designation_departments`
  ADD CONSTRAINT `designation_departments_ibfk_1` FOREIGN KEY (`designation_id`) REFERENCES `designation` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `designation_departments_ibfk_2` FOREIGN KEY (`department_id`) REFERENCES `department` (`id`) ON DELETE CASCADE;

ALTER TABLE `designation_jobroles`
  ADD CONSTRAINT `designation_jobroles_ibfk_1` FOREIGN KEY (`designation_id`) REFERENCES `designation` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `designation_jobroles_ibfk_2` FOREIGN KEY (`jobrole_id`) REFERENCES `job_role` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_jobroles_department` FOREIGN KEY (`department_id`) REFERENCES `department` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `division`
  ADD CONSTRAINT `division_ibfk_1` FOREIGN KEY (`department_id`) REFERENCES `department` (`id`);

ALTER TABLE `doctors`
  ADD CONSTRAINT `fk_doctors_division` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON UPDATE CASCADE;

ALTER TABLE `feedbacks`
  ADD CONSTRAINT `fk_feedbacks_task_id` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_feedbacks_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `task_change_requests`
  ADD CONSTRAINT `issue_assignments_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `issue_assignments_ibfk_2` FOREIGN KEY (`requested_by_user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

ALTER TABLE `change_request_types`
  ADD CONSTRAINT `issue_assignment_types_ibfk_1` FOREIGN KEY (`issue_assignment_id`) REFERENCES `task_change_requests` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `issue_assignment_types_ibfk_2` FOREIGN KEY (`issue_register_id`) REFERENCES `issue_register` (`id`) ON DELETE CASCADE;

ALTER TABLE `change_request_files`
  ADD CONSTRAINT `issue_documents_ibfk_1` FOREIGN KEY (`issue_user_assignment_id`) REFERENCES `change_request_assignees` (`id`) ON DELETE CASCADE;

ALTER TABLE `change_request_events`
  ADD CONSTRAINT `fk_issue_history_actor_id` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_issue_history_assigned_to_user_id` FOREIGN KEY (`assigned_to_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_issue_history_issue_assignment_id` FOREIGN KEY (`issue_assignment_id`) REFERENCES `task_change_requests` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_issue_history_parent_issue_id` FOREIGN KEY (`parent_issue_id`) REFERENCES `task_change_requests` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_issue_history_related_issue_id` FOREIGN KEY (`related_issue_id`) REFERENCES `task_change_requests` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_issue_history_related_user_id` FOREIGN KEY (`related_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_issue_history_task_id` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_issue_history_work_request_id` FOREIGN KEY (`work_request_id`) REFERENCES `project_requests` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `change_request_assignees`
  ADD CONSTRAINT `issue_user_assignments_ibfk_1` FOREIGN KEY (`issue_assignment_id`) REFERENCES `task_change_requests` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `issue_user_assignments_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

ALTER TABLE `job_role`
  ADD CONSTRAINT `job_role_ibfk_1` FOREIGN KEY (`department_id`) REFERENCES `department` (`id`) ON DELETE SET NULL;

ALTER TABLE `leaves`
  ADD CONSTRAINT `fk_leaves_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `master_card`
  ADD CONSTRAINT `fk_master_card_division` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_master_card_task_type` FOREIGN KEY (`task_type_id`) REFERENCES `task_type` (`id`) ON UPDATE CASCADE;

ALTER TABLE `master_data_requests`
  ADD CONSTRAINT `fk_mdr_requested_by` FOREIGN KEY (`requested_by`) REFERENCES `users` (`id`),
  ADD CONSTRAINT `fk_mdr_resolved_by` FOREIGN KEY (`resolved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;

ALTER TABLE `master_data_request_history`
  ADD CONSTRAINT `fk_mdrh_request` FOREIGN KEY (`request_id`) REFERENCES `master_data_requests` (`id`) ON DELETE CASCADE;

ALTER TABLE `pm_review_reminder_history`
  ADD CONSTRAINT `fk_pm_review_reminder_issue_assignment_id` FOREIGN KEY (`issue_assignment_id`) REFERENCES `task_change_requests` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_pm_review_reminder_task_id` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_pm_review_reminder_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_pm_review_reminder_work_request_id` FOREIGN KEY (`work_request_id`) REFERENCES `project_requests` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `project_request_reference`
  ADD CONSTRAINT `project_request_reference_ibfk_1` FOREIGN KEY (`project_id`) REFERENCES `project_type` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `project_request_reference_ibfk_2` FOREIGN KEY (`request_id`) REFERENCES `request_type` (`id`) ON DELETE CASCADE;

ALTER TABLE `request_division_reference`
  ADD CONSTRAINT `request_division_reference_ibfk_1` FOREIGN KEY (`request_id`) REFERENCES `request_type` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `request_division_reference_ibfk_2` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON DELETE CASCADE;

ALTER TABLE `sales`
  ADD CONSTRAINT `sales_ibfk_1` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON DELETE SET NULL;

ALTER TABLE `tasks`
  ADD CONSTRAINT `tasks_ibfk_2` FOREIGN KEY (`task_type_id`) REFERENCES `task_type` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `tasks_ibfk_3` FOREIGN KEY (`work_request_id`) REFERENCES `project_requests` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `tasks_ibfk_4` FOREIGN KEY (`request_type_id`) REFERENCES `request_type` (`id`) ON DELETE CASCADE;

ALTER TABLE `task_assignments`
  ADD CONSTRAINT `task_assignments_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `task_assignments_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

ALTER TABLE `task_dependencies`
  ADD CONSTRAINT `task_dependencies_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `task_dependencies_ibfk_2` FOREIGN KEY (`dependency_task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE;

ALTER TABLE `task_documents`
  ADD CONSTRAINT `task_documents_ibfk_1` FOREIGN KEY (`task_assignment_id`) REFERENCES `task_assignments` (`id`) ON DELETE CASCADE;

ALTER TABLE `task_history`
  ADD CONSTRAINT `fk_task_history_actor_id` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_task_history_assigned_to_user_id` FOREIGN KEY (`assigned_to_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_task_history_related_issue_id` FOREIGN KEY (`related_issue_id`) REFERENCES `task_change_requests` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_task_history_related_user_id` FOREIGN KEY (`related_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_task_history_task_id` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_task_history_work_request_id` FOREIGN KEY (`work_request_id`) REFERENCES `project_requests` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `task_project_reference`
  ADD CONSTRAINT `task_project_reference_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `task_type` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `task_project_reference_project` FOREIGN KEY (`project_id`) REFERENCES `project_type` (`id`);

ALTER TABLE `task_review_history`
  ADD CONSTRAINT `fk_task_history_relation` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `task_review_history_reviewer` FOREIGN KEY (`reviewer_id`) REFERENCES `users` (`id`);

ALTER TABLE `users`
  ADD CONSTRAINT `users_department` FOREIGN KEY (`department_id`) REFERENCES `department` (`id`),
  ADD CONSTRAINT `users_ibfk_1` FOREIGN KEY (`designation_id`) REFERENCES `designation` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `users_job_role` FOREIGN KEY (`job_role_id`) REFERENCES `job_role` (`id`),
  ADD CONSTRAINT `users_localtion` FOREIGN KEY (`job_role_id`) REFERENCES `job_role` (`id`),
  ADD CONSTRAINT `users_location` FOREIGN KEY (`location_id`) REFERENCES `location` (`id`);

ALTER TABLE `user_divisions`
  ADD CONSTRAINT `user_divisions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `user_divisions_ibfk_2` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON DELETE CASCADE;

ALTER TABLE `weekly_report_states`
  ADD CONSTRAINT `fk_weekly_report_states_division` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `work_medium`
  ADD CONSTRAINT `work_medium_ibfk_1` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE;

ALTER TABLE `work_reports`
  ADD CONSTRAINT `fk_work_reports_division` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_work_reports_task_type` FOREIGN KEY (`task_type_id`) REFERENCES `task_type` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_work_reports_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON UPDATE CASCADE;

ALTER TABLE `project_requests`
  ADD CONSTRAINT `work_requests_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `work_requests_ibfk_2` FOREIGN KEY (`request_type_id`) REFERENCES `request_type` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `work_requests_ibfk_3` FOREIGN KEY (`project_id`) REFERENCES `project_type` (`id`) ON DELETE SET NULL;

ALTER TABLE `project_request_deferrals`
  ADD CONSTRAINT `fk_work_request_deferrals_manager_id` FOREIGN KEY (`manager_id`) REFERENCES `users` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_work_request_deferrals_resubmitted_by_user_id` FOREIGN KEY (`resubmitted_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_work_request_deferrals_work_request_id` FOREIGN KEY (`work_request_id`) REFERENCES `project_requests` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `project_request_files`
  ADD CONSTRAINT `work_request_documents_ibfk_1` FOREIGN KEY (`work_request_id`) REFERENCES `project_requests` (`id`) ON DELETE CASCADE;

ALTER TABLE `project_request_events`
  ADD CONSTRAINT `fk_work_request_history_actor_id` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_work_request_history_related_issue_id` FOREIGN KEY (`related_issue_id`) REFERENCES `task_change_requests` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_work_request_history_related_manager_id` FOREIGN KEY (`related_manager_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_work_request_history_related_task_id` FOREIGN KEY (`related_task_id`) REFERENCES `tasks` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_work_request_history_related_user_id` FOREIGN KEY (`related_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_work_request_history_work_request_id` FOREIGN KEY (`work_request_id`) REFERENCES `project_requests` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `project_request_managers`
  ADD CONSTRAINT `work_request_managers_ibfk_1` FOREIGN KEY (`work_request_id`) REFERENCES `project_requests` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `work_request_managers_ibfk_2` FOREIGN KEY (`manager_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

-- Revamp tables for explicit scopes, immutable submissions and review records.
-- Legacy event and review rows remain in their original mapped history tables.

CREATE INDEX idx_revamp_users_email ON users (email);
CREATE INDEX idx_revamp_project_owner ON project_requests (user_id, is_deleted, id);
CREATE INDEX idx_revamp_project_owner_status ON project_requests (user_id, is_deleted, status, id);
CREATE INDEX idx_revamp_request_division ON request_division_reference (request_id, division_id);
CREATE INDEX idx_revamp_project_type ON project_request_reference (request_id, project_id);
CREATE UNIQUE INDEX uq_revamp_task_project_pair ON tasks (work_request_id, id);
CREATE UNIQUE INDEX uq_revamp_change_task_pair ON task_change_requests (task_id, id);

CREATE TABLE task_manager_assignments (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    task_id INT NOT NULL,
    manager_id INT NOT NULL,
    assigned_by INT NOT NULL,
    effective_from DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    effective_until DATETIME(6) NULL,
    ended_by INT NULL,
    end_reason VARCHAR(500) NULL,
    PRIMARY KEY (id),
    KEY idx_task_management_scope (task_id, effective_until, manager_id),
    KEY idx_task_management_actor (manager_id, effective_until, task_id),
    CONSTRAINT fk_revamp_tma_task FOREIGN KEY (task_id) REFERENCES tasks (id),
    CONSTRAINT fk_revamp_tma_manager FOREIGN KEY (manager_id) REFERENCES users (id),
    CONSTRAINT fk_revamp_tma_assigner FOREIGN KEY (assigned_by) REFERENCES users (id),
    CONSTRAINT fk_revamp_tma_ender FOREIGN KEY (ended_by) REFERENCES users (id),
    CONSTRAINT chk_revamp_tma_window CHECK (effective_until IS NULL OR effective_until >= effective_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE management_delegations (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    project_request_id INT NOT NULL,
    task_id INT NULL,
    grantor_id INT NOT NULL,
    delegate_id INT NOT NULL,
    starts_at DATETIME(6) NOT NULL,
    ends_at DATETIME(6) NOT NULL,
    revoked_at DATETIME(6) NULL,
    revoked_by INT NULL,
    reason VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY idx_revamp_delegate_scope (delegate_id, project_request_id, task_id, revoked_at, ends_at),
    CONSTRAINT fk_revamp_delegation_project FOREIGN KEY (project_request_id) REFERENCES project_requests (id),
    CONSTRAINT fk_revamp_delegation_task_scope FOREIGN KEY (project_request_id, task_id) REFERENCES tasks (work_request_id, id),
    CONSTRAINT fk_revamp_delegation_grantor FOREIGN KEY (grantor_id) REFERENCES users (id),
    CONSTRAINT fk_revamp_delegation_delegate FOREIGN KEY (delegate_id) REFERENCES users (id),
    CONSTRAINT fk_revamp_delegation_revoker FOREIGN KEY (revoked_by) REFERENCES users (id),
    CONSTRAINT chk_revamp_delegation_window CHECK (ends_at > starts_at),
    CONSTRAINT chk_revamp_delegation_actors CHECK (grantor_id <> delegate_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE work_submissions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    task_id INT NOT NULL,
    change_request_id INT NULL,
    change_scope_id INT AS (IFNULL(change_request_id, 0)) PERSISTENT,
    version_no INT UNSIGNED NOT NULL,
    submitted_by INT NOT NULL,
    notes TEXT NULL,
    submitted_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    UNIQUE KEY uq_revamp_submission_version (task_id, change_scope_id, version_no),
    CONSTRAINT fk_revamp_submission_task FOREIGN KEY (task_id) REFERENCES tasks (id),
    CONSTRAINT fk_revamp_submission_change_scope FOREIGN KEY (task_id, change_request_id) REFERENCES task_change_requests (task_id, id),
    CONSTRAINT fk_revamp_submission_author FOREIGN KEY (submitted_by) REFERENCES users (id),
    CONSTRAINT chk_revamp_submission_version CHECK (version_no > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE submission_files (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    submission_id BIGINT UNSIGNED NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    storage_key VARCHAR(500) NOT NULL,
    mime_type VARCHAR(255) NULL,
    size_bytes BIGINT UNSIGNED NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY idx_revamp_submission_files (submission_id, id),
    CONSTRAINT fk_revamp_submission_file FOREIGN KEY (submission_id) REFERENCES work_submissions (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE submission_reviews (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    submission_id BIGINT UNSIGNED NOT NULL,
    reviewer_id INT NOT NULL,
    review_stage ENUM('manager', 'pmt') NOT NULL,
    decision ENUM('approved', 'rejected', 'change_requested') NOT NULL,
    reason TEXT NULL,
    reviewed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY idx_revamp_submission_review (submission_id, id),
    CONSTRAINT fk_revamp_review_submission FOREIGN KEY (submission_id) REFERENCES work_submissions (id),
    CONSTRAINT fk_revamp_review_actor FOREIGN KEY (reviewer_id) REFERENCES users (id),
    CONSTRAINT chk_revamp_review_reason CHECK (decision <> 'rejected' OR COALESCE(CHAR_LENGTH(TRIM(reason)), 0) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE business_audit_events (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    project_request_id INT NULL,
    task_id INT NULL,
    change_request_id INT NULL,
    actor_id INT NULL,
    event_type VARCHAR(100) NOT NULL,
    previous_data JSON NULL,
    next_data JSON NULL,
    reason TEXT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY idx_revamp_audit_project (project_request_id, id),
    KEY idx_revamp_audit_task (task_id, id),
    KEY idx_revamp_audit_change (change_request_id, id),
    KEY idx_revamp_audit_actor (actor_id, id),
    CONSTRAINT fk_revamp_audit_project FOREIGN KEY (project_request_id) REFERENCES project_requests (id),
    CONSTRAINT fk_revamp_audit_task FOREIGN KEY (task_id) REFERENCES tasks (id),
    CONSTRAINT fk_revamp_audit_task_scope FOREIGN KEY (project_request_id, task_id) REFERENCES tasks (work_request_id, id),
    CONSTRAINT fk_revamp_audit_change FOREIGN KEY (change_request_id) REFERENCES task_change_requests (id),
    CONSTRAINT fk_revamp_audit_change_scope FOREIGN KEY (task_id, change_request_id) REFERENCES task_change_requests (task_id, id),
    CONSTRAINT fk_revamp_audit_actor FOREIGN KEY (actor_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
