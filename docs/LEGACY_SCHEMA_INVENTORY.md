# Legacy schema inventory

Column definitions, indexes, constraints and auto-increment declarations extracted from the dump. Counts include every exported tuple, including soft-deleted rows. None of the inserted values are reproduced here.

## `about_project`

10 rows.

```sql
`id` int(11) NOT NULL
`type` enum('output_devices','target_audience') NOT NULL
`category` varchar(100) NOT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11
```

## `activity`

1 rows.

```sql
`id` int(11) NOT NULL
`created_user_id` int(11) DEFAULT NULL
`division_id` int(11) NOT NULL
`visible_to` enum('MR','AM','RM','ZM','NSM','HO','ALL') NOT NULL
`activity_name` varchar(255) NOT NULL
`start_date` date DEFAULT NULL
`end_date` date DEFAULT NULL
`activity_link` varchar(500) DEFAULT NULL
`data_link` varchar(500) DEFAULT NULL
`description` text DEFAULT NULL
`comment` text DEFAULT NULL
`activity_status` tinyint(4) NOT NULL DEFAULT 1 COMMENT '0 = Inactive, 1 = Active'
`created_at` datetime NOT NULL DEFAULT current_timestamp()
`updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `idx_activity_division` (`division_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2
ADD CONSTRAINT `fk_activity_division` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON UPDATE CASCADE
```

## `change_issue_tasktype`

1,492 rows.

```sql
`id` int(11) NOT NULL
`task_id` int(11) NOT NULL
`change_issue_id` int(11) NOT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `fk_issue_reference` (`change_issue_id`)
ADD KEY `fk_task_reference` (`task_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1497
ADD CONSTRAINT `fk_issue_reference` FOREIGN KEY (`change_issue_id`) REFERENCES `issue_register` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `fk_task_reference` FOREIGN KEY (`task_id`) REFERENCES `task_type` (`id`) ON DELETE CASCADE
```

## `department`

9 rows.

```sql
`id` int(11) NOT NULL
`department_name` varchar(100) NOT NULL
`description` text DEFAULT NULL
`state` enum('active','inactive') DEFAULT 'active'
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10
```

## `designation`

23 rows.

```sql
`id` int(11) NOT NULL
`designation_name` varchar(100) NOT NULL
`designation_category` varchar(50) NOT NULL
`state` enum('active','inactive') DEFAULT 'active'
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=24
```

## `designation_departments`

71 rows.

```sql
`id` int(11) NOT NULL
`designation_id` int(11) NOT NULL
`department_id` int(11) NOT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `designation_departments_ibfk_1` (`designation_id`)
ADD KEY `designation_departments_ibfk_2` (`department_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=72
ADD CONSTRAINT `designation_departments_ibfk_1` FOREIGN KEY (`designation_id`) REFERENCES `designation` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `designation_departments_ibfk_2` FOREIGN KEY (`department_id`) REFERENCES `department` (`id`) ON DELETE CASCADE
```

## `designation_jobroles`

71 rows.

```sql
`id` int(11) NOT NULL
`designation_id` int(11) NOT NULL
`jobrole_id` int(11) NOT NULL
`department_id` int(11) NOT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `designation_jobroles_ibfk_1` (`designation_id`)
ADD KEY `designation_jobroles_ibfk_2` (`jobrole_id`)
ADD KEY `fk_jobroles_department` (`department_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=72
ADD CONSTRAINT `designation_jobroles_ibfk_1` FOREIGN KEY (`designation_id`) REFERENCES `designation` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `designation_jobroles_ibfk_2` FOREIGN KEY (`jobrole_id`) REFERENCES `job_role` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `fk_jobroles_department` FOREIGN KEY (`department_id`) REFERENCES `department` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
```

## `division`

42 rows.

```sql
`id` int(11) NOT NULL
`title` varchar(100) NOT NULL
`department_id` int(11) NOT NULL
`description` text DEFAULT NULL
`state` enum('active','inactive') DEFAULT 'active'
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `division_ibfk_1` (`department_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=43
ADD CONSTRAINT `division_ibfk_1` FOREIGN KEY (`department_id`) REFERENCES `department` (`id`)
```

## `doctors`

0 rows.

```sql
`id` int(11) UNSIGNED NOT NULL
`dr_name` varchar(255) NOT NULL
`dr_pcode` varchar(255) DEFAULT NULL
`sap_code` varchar(100) DEFAULT NULL
`speciality` varchar(255) DEFAULT NULL
`prescriber_status` varchar(50) DEFAULT NULL
`division_id` int(11) NOT NULL
ADD PRIMARY KEY (`id`)
ADD KEY `idx_division_id` (`division_id`)
MODIFY `id` int(11) UNSIGNED NOT NULL AUTO_INCREMENT
ADD CONSTRAINT `fk_doctors_division` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON UPDATE CASCADE
```

## `feedbacks`

410 rows.

```sql
`id` int(11) NOT NULL
`task_id` int(11) NOT NULL
`user_id` int(11) NOT NULL
`rating_functionality` tinyint(4) NOT NULL COMMENT 'Rating for functionality and ease of use (1-5)'
`rating_timeliness` tinyint(4) NOT NULL COMMENT 'Rating for timeliness of delivery (1-5)'
`rating_communication` tinyint(4) NOT NULL COMMENT 'Rating for communication and responsiveness (1-5)'
`recommendation_score` tinyint(4) NOT NULL COMMENT 'Likelihood to recommend (0-10)'
`comments` text DEFAULT NULL COMMENT 'Optional feedback comments'
`question` text DEFAULT NULL COMMENT 'Question or concern raised by the user regarding the task'
`rating_functionality_comment` text DEFAULT NULL COMMENT 'Comment for functionality rating (required when rating < 4)'
`rating_timeliness_comment` text DEFAULT NULL COMMENT 'Comment for timeliness rating (required when rating < 4)'
`rating_communication_comment` text DEFAULT NULL COMMENT 'Comment for communication rating (required when rating < 4)'
`is_deleted` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Soft delete flag - 0=active, 1=deleted'
`created_at` datetime NOT NULL DEFAULT current_timestamp()
`updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `idx_feedbacks_task_id` (`task_id`)
ADD KEY `idx_feedbacks_user_id` (`user_id`)
ADD KEY `idx_feedbacks_is_deleted` (`is_deleted`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=415
ADD CONSTRAINT `fk_feedbacks_task_id` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
ADD CONSTRAINT `fk_feedbacks_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
```

## `issue_assignments`

1,836 rows.

```sql
`id` int(11) NOT NULL
`issue_id` int(11) DEFAULT NULL COMMENT 'Self-referenced to parent issue_assignments (for issue-related changes)'
`task_id` int(11) DEFAULT NULL COMMENT 'Linked to tasks table (for task-related changes)'
`requested_by_user_id` int(11) NOT NULL COMMENT 'User who requested the change (requester)'
`assignment_type` enum('new','mod') NOT NULL DEFAULT 'new' COMMENT 'new=first time, mod=modification'
`version` varchar(10) NOT NULL DEFAULT 'V1' COMMENT 'Dynamic version - V1, V2, V3, etc.'
`description` text DEFAULT NULL COMMENT 'Details about the issue/change requested'
`deadline` date DEFAULT NULL COMMENT 'Deadline for the issue assignment'
`intimate_team` tinyint(1) DEFAULT 0 COMMENT 'Flag to intimate team (0=no, 1=yes)'
`intimate_client` tinyint(1) DEFAULT 0 COMMENT '0=not shared with client, 1=shared with client for review'
`task_count` int(11) DEFAULT 0 COMMENT 'Count of tasks for this issue assignment'
`start_date` date DEFAULT NULL COMMENT 'Start date for the issue assignment'
`end_date` date DEFAULT NULL COMMENT 'End date for the issue assignment'
`link` varchar(500) DEFAULT NULL COMMENT 'Link URL for the issue assignment'
`status` enum('m_pending','u_pending','m_accepted','u_accepted','in_progress','completed','rejected','on_hold','cancelled') DEFAULT 'm_pending'
`review` enum('pending','approved','change_request') DEFAULT 'pending' COMMENT 'Review status - pending, approved, or change_request'
`review_stage` enum('not_started','manager_review','pm_review','change_requested','final_approved') DEFAULT 'not_started' COMMENT 'Review stage - not_started, manager_review, pm_review, change_requested, final_approved'
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
`shared_with_client_at` datetime DEFAULT NULL COMMENT 'Date when issue was shared with client for review'
`no_of_options_provided` int(11) DEFAULT 0 COMMENT 'Number of options provided for content work'
`no_of_words_written` int(11) DEFAULT 0 COMMENT 'Number of words written for content work'
`options_submitted` int(11) DEFAULT 0 COMMENT 'Number of options submitted'
`concept_work` tinyint(1) DEFAULT 0 COMMENT 'Concept work done - 0=no, 1=yes'
`resize_work` tinyint(1) DEFAULT 0 COMMENT 'Resize work done - 0=no, 1=yes'
`no_of_concepts` int(11) DEFAULT 0 COMMENT 'Number of concepts created'
`duration_minutes` int(11) DEFAULT 0 COMMENT 'Duration in minutes'
`duration_seconds` int(11) DEFAULT 0 COMMENT 'Duration in seconds'
`product_shoot` tinyint(1) DEFAULT 0 COMMENT 'Product shoot done - 0=no, 1=yes'
`no_of_products_shot` int(11) DEFAULT 0 COMMENT 'Number of products shot'
`shoot_setup` tinyint(1) DEFAULT 0 COMMENT 'Shoot setup done - 0=no, 1=yes'
`no_of_resize` int(11) DEFAULT 0 COMMENT 'Number of resize operations'
`responsive_screen` tinyint(1) DEFAULT 0 COMMENT 'Responsive screen work done - 0=no, 1=yes'
`no_of_responsive_screen` int(11) DEFAULT 0 COMMENT 'Number of responsive screens'
`no_of_images_videos_audio` int(11) NOT NULL DEFAULT 0 COMMENT 'Count of uploaded images, videos and audio files'
`comments` text DEFAULT NULL COMMENT 'Optional comments when submitting/completing an issue'
`notification_alert` int(11) NOT NULL DEFAULT 0
`is_deleted` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Soft delete flag - 0=active, 1=deleted'
ADD PRIMARY KEY (`id`)
ADD KEY `issue_assignments_ibfk_1` (`task_id`)
ADD KEY `issue_assignments_ibfk_2` (`requested_by_user_id`)
ADD KEY `idx_issue_assignments_notification_alert` (`notification_alert`)
ADD KEY `idx_issue_assignments_task_deleted` (`task_id`,`is_deleted`)
ADD KEY `idx_issue_assignments_parent` (`issue_id`)
ADD KEY `idx_issue_assignments_status_deleted` (`status`,`is_deleted`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1882
ADD CONSTRAINT `issue_assignments_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `issue_assignments_ibfk_2` FOREIGN KEY (`requested_by_user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
```

## `issue_assignment_types`

2,360 rows.

```sql
`id` int(11) NOT NULL
`issue_assignment_id` int(11) NOT NULL COMMENT 'Reference to issue_assignments table'
`issue_register_id` int(11) NOT NULL COMMENT 'Reference to issue_register table (change_issue_type)'
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `issue_assignment_types_ibfk_1` (`issue_assignment_id`)
ADD KEY `issue_assignment_types_ibfk_2` (`issue_register_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2437
ADD CONSTRAINT `issue_assignment_types_ibfk_1` FOREIGN KEY (`issue_assignment_id`) REFERENCES `issue_assignments` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `issue_assignment_types_ibfk_2` FOREIGN KEY (`issue_register_id`) REFERENCES `issue_register` (`id`) ON DELETE CASCADE
```

## `issue_documents`

2,430 rows.

```sql
`id` int(11) NOT NULL
`issue_user_assignment_id` int(11) NOT NULL COMMENT 'Linked to issue_user_assignments table'
`document_name` varchar(255) NOT NULL
`document_path` varchar(500) NOT NULL
`document_type` varchar(255) DEFAULT NULL
`document_size` int(11) DEFAULT NULL
`version` varchar(10) NOT NULL DEFAULT 'V1' COMMENT 'Document version - V1, V2, V3, etc.'
`status` enum('uploading','uploaded','failed') DEFAULT 'uploading'
`review` enum('pending','approved','change_request') DEFAULT 'pending' COMMENT 'Document review status - pending, approved, or change_request'
`intimate_client` tinyint(1) DEFAULT 0 COMMENT '0=not shared with client, 1=shared with client for review'
`uploaded_at` timestamp NULL DEFAULT current_timestamp()
`uploaded_by` enum('user','pmt') DEFAULT 'user' COMMENT 'Who uploaded the document: user=team member, pmt=project manager/client'
ADD PRIMARY KEY (`id`)
ADD KEY `issue_documents_ibfk_1` (`issue_user_assignment_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2505
ADD CONSTRAINT `issue_documents_ibfk_1` FOREIGN KEY (`issue_user_assignment_id`) REFERENCES `issue_user_assignments` (`id`) ON DELETE CASCADE
```

## `issue_history`

11,463 rows.

```sql
`id` int(11) NOT NULL
`issue_assignment_id` int(11) NOT NULL
`task_id` int(11) DEFAULT NULL
`work_request_id` int(11) DEFAULT NULL
`parent_issue_id` int(11) DEFAULT NULL
`action` varchar(100) NOT NULL
`actor_id` int(11) DEFAULT NULL
`actor_type` varchar(50) DEFAULT NULL
`actor_name` varchar(255) DEFAULT NULL
`actor_email` varchar(255) DEFAULT NULL
`previous_status` varchar(50) DEFAULT NULL
`new_status` varchar(50) DEFAULT NULL
`previous_review` varchar(50) DEFAULT NULL
`new_review` varchar(50) DEFAULT NULL
`previous_review_stage` varchar(50) DEFAULT NULL
`new_review_stage` varchar(50) DEFAULT NULL
`previous_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`previous_data`))
`changes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`changes`))
`next_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`next_data`))
`comments` text DEFAULT NULL
`related_user_id` int(11) DEFAULT NULL
`related_user_name` varchar(255) DEFAULT NULL
`assigned_to_user_id` int(11) DEFAULT NULL
`assigned_to_user_name` varchar(255) DEFAULT NULL
`related_issue_id` int(11) DEFAULT NULL
`created_at` datetime NOT NULL
`updated_at` datetime NOT NULL
ADD PRIMARY KEY (`id`)
ADD KEY `idx_issue_history_issue_assignment_id` (`issue_assignment_id`)
ADD KEY `idx_issue_history_task_id` (`task_id`)
ADD KEY `idx_issue_history_work_request_id` (`work_request_id`)
ADD KEY `idx_issue_history_actor_id` (`actor_id`)
ADD KEY `idx_issue_history_created_at` (`created_at`)
ADD KEY `idx_issue_history_related_user_id` (`related_user_id`)
ADD KEY `idx_issue_history_assigned_to_user_id` (`assigned_to_user_id`)
ADD KEY `fk_issue_history_parent_issue_id` (`parent_issue_id`)
ADD KEY `fk_issue_history_related_issue_id` (`related_issue_id`)
ADD KEY `idx_issue_history_issue_action_created` (`issue_assignment_id`,`action`,`created_at`)
ADD KEY `idx_issue_history_task_action` (`task_id`,`action`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11855
ADD CONSTRAINT `fk_issue_history_actor_id` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_issue_history_assigned_to_user_id` FOREIGN KEY (`assigned_to_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_issue_history_issue_assignment_id` FOREIGN KEY (`issue_assignment_id`) REFERENCES `issue_assignments` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
ADD CONSTRAINT `fk_issue_history_parent_issue_id` FOREIGN KEY (`parent_issue_id`) REFERENCES `issue_assignments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_issue_history_related_issue_id` FOREIGN KEY (`related_issue_id`) REFERENCES `issue_assignments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_issue_history_related_user_id` FOREIGN KEY (`related_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_issue_history_task_id` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_issue_history_work_request_id` FOREIGN KEY (`work_request_id`) REFERENCES `work_requests` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
```

## `issue_register`

28 rows.

```sql
`id` int(11) NOT NULL
`change_issue_type` varchar(100) NOT NULL
`description` text DEFAULT NULL
`quantification` varchar(100) DEFAULT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=29
```

## `issue_user_assignments`

1,925 rows.

```sql
`id` int(11) NOT NULL
`issue_assignment_id` int(11) NOT NULL COMMENT 'Linked to issue_assignments table'
`user_id` int(11) NOT NULL COMMENT 'User assigned to work on this issue'
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `issue_user_assignments_ibfk_1` (`issue_assignment_id`)
ADD KEY `issue_user_assignments_ibfk_2` (`user_id`)
ADD KEY `idx_iua_issue_user` (`issue_assignment_id`,`user_id`)
ADD KEY `idx_iua_user_issue` (`user_id`,`issue_assignment_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1988
ADD CONSTRAINT `issue_user_assignments_ibfk_1` FOREIGN KEY (`issue_assignment_id`) REFERENCES `issue_assignments` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `issue_user_assignments_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
```

## `job_role`

22 rows.

```sql
`id` int(11) NOT NULL
`role_title` varchar(100) NOT NULL
`level` varchar(50) DEFAULT NULL
`description` text DEFAULT NULL
`department_id` int(11) DEFAULT NULL
`state` enum('active','inactive') DEFAULT 'active'
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `job_role_ibfk_1` (`department_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=23
ADD CONSTRAINT `job_role_ibfk_1` FOREIGN KEY (`department_id`) REFERENCES `department` (`id`) ON DELETE SET NULL
```

## `leaves`

697 rows.

```sql
`id` int(11) NOT NULL
`from_date` date NOT NULL
`to_date` date NOT NULL
`user_id` int(11) NOT NULL
`leave_day_type` enum('Full day','Half day','Short Hours','WFH') NOT NULL DEFAULT 'Full day'
`leave_type` enum('Unplanned','Planned') NOT NULL DEFAULT 'Unplanned'
`status` enum('Inform','Not Inform') NOT NULL DEFAULT 'Inform'
`leave_reason` enum('Emergency','Medical','Family Emergency','Feeling not well','Go Early','Personal','Hospitalized','WFH','Short Leave','Optional','Sick Leave','Going Early','Reached late','FWFH','RWFH') NOT NULL DEFAULT 'Feeling not well'
`remark` text DEFAULT NULL
`checker_remark` text DEFAULT NULL
`day` varchar(20) DEFAULT NULL
`month` varchar(20) DEFAULT NULL
`year` int(11) DEFAULT NULL
`vertical` varchar(100) DEFAULT NULL
`days_count` decimal(4,1) DEFAULT 1.0
`reason` text DEFAULT NULL
`is_deleted` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Soft delete flag - 0=active, 1=deleted'
`created_at` datetime NOT NULL DEFAULT current_timestamp()
`updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `idx_leaves_from_date` (`from_date`)
ADD KEY `idx_leaves_to_date` (`to_date`)
ADD KEY `idx_leaves_user_id` (`user_id`)
ADD KEY `idx_leaves_vertical` (`vertical`)
ADD KEY `idx_leaves_is_deleted` (`is_deleted`)
ADD KEY `idx_leaves_year_month` (`year`,`month`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=699
ADD CONSTRAINT `fk_leaves_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
```

## `leave_history`

3 rows.

```sql
`id` int(11) NOT NULL
`source_file` varchar(255) NOT NULL
`file_size` int(11) DEFAULT NULL
`file_type` varchar(20) DEFAULT NULL
`upload_job_id` varchar(100) DEFAULT NULL
`status` enum('success','failed','partial') NOT NULL DEFAULT 'success'
`rows_processed` int(11) DEFAULT NULL
`created_at` datetime NOT NULL DEFAULT current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `idx_leave_history_created_at` (`created_at`)
ADD KEY `idx_leave_history_upload_job_id` (`upload_job_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4
```

## `location`

3 rows.

```sql
`id` int(11) NOT NULL
`location_name` varchar(100) NOT NULL
`type` enum('HO','HQ','Field','Other') NOT NULL
`description` text DEFAULT NULL
`state` enum('active','inactive') DEFAULT 'active'
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4
```

## `master_card`

101 rows.

```sql
`id` int(11) NOT NULL
`division_id` int(11) NOT NULL
`division_name` varchar(255) NOT NULL
`task_type_id` int(11) NOT NULL
`task_type_name` varchar(255) NOT NULL
`unit_basis` varchar(255) NOT NULL DEFAULT '' COMMENT 'Unit basis for the rate'
`new_work_rate` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'New work rate'
`changes_rate` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Changes rate'
`concept_charge` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Concept charge'
`ai_charges` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'AI charges'
`no_of_resize_pages` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Number of resize pages'
`last_moment` decimal(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Last moment charge'
`financial_year` varchar(9) NOT NULL DEFAULT 'FY 25-26' COMMENT 'Financial year'
`created_at` datetime NOT NULL DEFAULT current_timestamp()
`updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `idx_master_card_division_id` (`division_id`)
ADD KEY `idx_master_card_task_type_id` (`task_type_id`)
ADD KEY `idx_master_card_financial_year` (`financial_year`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=102
ADD CONSTRAINT `fk_master_card_division` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON UPDATE CASCADE
ADD CONSTRAINT `fk_master_card_task_type` FOREIGN KEY (`task_type_id`) REFERENCES `task_type` (`id`) ON UPDATE CASCADE
```

## `master_card_history`

1 rows.

```sql
`id` int(11) NOT NULL
`source_file` varchar(255) NOT NULL COMMENT 'Uploaded file name'
`file_size` int(11) NOT NULL COMMENT 'File size in bytes'
`file_type` varchar(10) NOT NULL COMMENT 'File type: xlsx or csv'
`upload_job_id` varchar(100) DEFAULT NULL COMMENT 'Job ID from SSE process'
`uploaded_at` datetime NOT NULL DEFAULT current_timestamp()
`status` varchar(20) NOT NULL DEFAULT 'success' COMMENT 'Upload status: success or failed'
`rows_processed` int(11) NOT NULL DEFAULT 0
ADD PRIMARY KEY (`id`)
ADD KEY `idx_history_upload_time` (`uploaded_at`)
ADD KEY `idx_history_job_id` (`upload_job_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2
```

## `master_data_requests`

1 rows.

```sql
`id` int(11) NOT NULL
`requested_by` int(11) NOT NULL
`entity` varchar(40) NOT NULL
`action` enum('add','change','remove','other') NOT NULL DEFAULT 'other'
`target_id` int(11) DEFAULT NULL
`target_label` varchar(255) DEFAULT NULL
`title` varchar(200) NOT NULL
`details` text DEFAULT NULL
`status` enum('pending','in_progress','done','rejected') NOT NULL DEFAULT 'pending'
`admin_remark` text DEFAULT NULL
`resolved_by` int(11) DEFAULT NULL
`resolved_at` datetime DEFAULT NULL
`email_status` varchar(20) DEFAULT NULL
`created_at` datetime NOT NULL DEFAULT current_timestamp()
`updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `idx_mdr_status` (`status`,`id`)
ADD KEY `idx_mdr_requested_by` (`requested_by`,`id`)
ADD KEY `fk_mdr_resolved_by` (`resolved_by`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2
ADD CONSTRAINT `fk_mdr_requested_by` FOREIGN KEY (`requested_by`) REFERENCES `users` (`id`)
ADD CONSTRAINT `fk_mdr_resolved_by` FOREIGN KEY (`resolved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
```

## `master_data_request_history`

2 rows.

```sql
`id` int(11) NOT NULL
`request_id` int(11) NOT NULL
`action` varchar(30) NOT NULL
`actor_id` int(11) DEFAULT NULL
`actor_name` varchar(255) DEFAULT NULL
`from_status` varchar(20) DEFAULT NULL
`to_status` varchar(20) DEFAULT NULL
`remark` text DEFAULT NULL
`created_at` datetime NOT NULL DEFAULT current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `idx_mdrh_request` (`request_id`,`id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3
ADD CONSTRAINT `fk_mdrh_request` FOREIGN KEY (`request_id`) REFERENCES `master_data_requests` (`id`) ON DELETE CASCADE
```

## `pm_review_reminder_history`

17,114 rows.

```sql
`id` int(11) NOT NULL
`work_request_id` int(11) NOT NULL
`user_id` int(11) NOT NULL
`task_id` int(11) DEFAULT NULL
`issue_assignment_id` int(11) DEFAULT NULL
`reminder_type` varchar(50) NOT NULL DEFAULT 'pm_review_pending'
`items_count` int(11) NOT NULL DEFAULT 0
`items_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`items_data`))
`email_status` varchar(50) NOT NULL DEFAULT 'sent'
`sent_at` datetime NOT NULL DEFAULT current_timestamp()
`created_at` datetime NOT NULL DEFAULT current_timestamp()
`updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `idx_pm_review_reminder_work_request_id` (`work_request_id`)
ADD KEY `idx_pm_review_reminder_user_id` (`user_id`)
ADD KEY `idx_pm_review_reminder_task_id` (`task_id`)
ADD KEY `idx_pm_review_reminder_issue_assignment_id` (`issue_assignment_id`)
ADD KEY `idx_pm_review_reminder_sent_at` (`sent_at`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=17190
ADD CONSTRAINT `fk_pm_review_reminder_issue_assignment_id` FOREIGN KEY (`issue_assignment_id`) REFERENCES `issue_assignments` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
ADD CONSTRAINT `fk_pm_review_reminder_task_id` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
ADD CONSTRAINT `fk_pm_review_reminder_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
ADD CONSTRAINT `fk_pm_review_reminder_work_request_id` FOREIGN KEY (`work_request_id`) REFERENCES `work_requests` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
```

## `project_request_reference`

64 rows.

```sql
`id` int(11) NOT NULL
`project_id` int(11) NOT NULL
`request_id` int(11) NOT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `project_request_reference_ibfk_1` (`project_id`)
ADD KEY `project_request_reference_ibfk_2` (`request_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=65
ADD CONSTRAINT `project_request_reference_ibfk_1` FOREIGN KEY (`project_id`) REFERENCES `project_type` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `project_request_reference_ibfk_2` FOREIGN KEY (`request_id`) REFERENCES `request_type` (`id`) ON DELETE CASCADE
```

## `project_type`

32 rows.

```sql
`id` int(11) NOT NULL
`project_type` varchar(100) NOT NULL
`description` text DEFAULT NULL
`quantification` varchar(100) DEFAULT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=33
```

## `request_division_reference`

10 rows.

```sql
`id` int(11) NOT NULL
`request_id` int(11) NOT NULL
`division_id` int(11) NOT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `request_division_reference_ibfk_1` (`request_id`)
ADD KEY `request_division_reference_ibfk_2` (`division_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11
ADD CONSTRAINT `request_division_reference_ibfk_1` FOREIGN KEY (`request_id`) REFERENCES `request_type` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `request_division_reference_ibfk_2` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON DELETE CASCADE
```

## `request_type`

6 rows.

```sql
`id` int(11) NOT NULL
`request_type` varchar(100) NOT NULL
`description` text DEFAULT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7
```

## `sales`

2 rows.

```sql
`id` int(11) NOT NULL
`emp_code` int(11) NOT NULL
`emp_name` varchar(100) NOT NULL
`level` varchar(50) DEFAULT NULL
`hq` varchar(100) DEFAULT NULL
`region` varchar(100) DEFAULT NULL
`zone` varchar(100) DEFAULT NULL
`division_id` int(11) DEFAULT NULL
`sap_code` int(11) NOT NULL
`am_sapcode` int(11) NOT NULL
`rm_sapcode` int(11) NOT NULL
`zm_sapcode` int(11) NOT NULL
`mobile_number` varchar(15) DEFAULT NULL
`email_id` varchar(100) NOT NULL
`user_type` enum('sales') DEFAULT 'sales'
`email_verified_status` tinyint(1) DEFAULT 0
`password` varchar(255) DEFAULT NULL
`account_status` enum('pending','active','inactive','locked','rejected','vacant') DEFAULT 'pending'
`last_login` datetime DEFAULT NULL
`login_attempts` int(11) DEFAULT 0
`lock_until` datetime DEFAULT NULL
`password_changed_at` datetime DEFAULT NULL
`password_expires_at` datetime DEFAULT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `sales_ibfk_1` (`division_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3
ADD CONSTRAINT `sales_ibfk_1` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON DELETE SET NULL
```

## `tasks`

2,812 rows.

```sql
`id` int(11) NOT NULL
`task_name` varchar(255) NOT NULL
`description` text DEFAULT NULL
`request_type_id` int(11) NOT NULL
`task_type_id` int(11) NOT NULL
`work_request_id` int(11) NOT NULL
`deadline` date DEFAULT NULL
`status` enum('draft','pending','accepted','assigned','in_progress','completed','rejected','deferred','cancelled') DEFAULT 'pending'
`version` varchar(10) NOT NULL DEFAULT 'V1' COMMENT 'Task version'
`assignment_type` enum('new','mod') NOT NULL DEFAULT 'new' COMMENT 'new=first time assignment, mod=modification request'
`intimate_team` tinyint(1) DEFAULT 0
`intimate_client` tinyint(1) DEFAULT 0 COMMENT '0=not shared with client, 1=shared with client for review'
`task_count` int(11) DEFAULT 0
`link` varchar(500) DEFAULT NULL
`start_date` date DEFAULT NULL
`end_date` date DEFAULT NULL
`review` enum('pending','approved','change_request') DEFAULT 'pending' COMMENT 'Review status - pending, approved, or change_request'
`review_stage` enum('not_started','manager_review','pm_review','change_requested','final_approved') DEFAULT 'not_started' COMMENT 'Current review stage - not_started, manager_review, pm_review, change_requested, final_approved'
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
`shared_with_client_at` datetime DEFAULT NULL COMMENT 'Date when task was shared with client for review'
`no_of_options_provided` int(11) DEFAULT 0 COMMENT 'Number of options provided for content work'
`no_of_words_written` int(11) DEFAULT 0 COMMENT 'Number of words written for content work'
`options_submitted` int(11) DEFAULT 0 COMMENT 'Number of options submitted'
`concept_work` tinyint(1) DEFAULT 0 COMMENT 'Concept work done - 0=no, 1=yes'
`resize_work` tinyint(1) DEFAULT 0 COMMENT 'Resize work done - 0=no, 1=yes'
`no_of_concepts` int(11) DEFAULT 0 COMMENT 'Number of concepts created'
`duration_minutes` int(11) DEFAULT 0 COMMENT 'Duration in minutes'
`duration_seconds` int(11) DEFAULT 0 COMMENT 'Duration in seconds'
`product_shoot` tinyint(1) DEFAULT 0 COMMENT 'Product shoot done - 0=no, 1=yes'
`no_of_products_shot` int(11) DEFAULT 0 COMMENT 'Number of products shot'
`shoot_setup` tinyint(1) DEFAULT 0 COMMENT 'Shoot setup done - 0=no, 1=yes'
`no_of_resize` int(11) DEFAULT 0 COMMENT 'Number of resize operations'
`responsive_screen` tinyint(1) DEFAULT 0 COMMENT 'Responsive screen work done - 0=no, 1=yes'
`no_of_responsive_screen` int(11) DEFAULT 0 COMMENT 'Number of responsive screens'
`no_of_images_videos_audio` int(11) NOT NULL DEFAULT 0 COMMENT 'Count of uploaded images, videos and audio files'
`comments` text DEFAULT NULL COMMENT 'Optional comments when submitting/completing a task'
`notification_alert` int(11) NOT NULL DEFAULT 0
`is_deleted` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Soft delete flag - 0=active, 1=deleted'
ADD PRIMARY KEY (`id`)
ADD KEY `tasks_ibfk_2` (`task_type_id`)
ADD KEY `tasks_ibfk_3` (`work_request_id`)
ADD KEY `tasks_ibfk_4` (`request_type_id`)
ADD KEY `idx_tasks_notification_alert` (`notification_alert`)
ADD KEY `id` (`id`)
ADD KEY `idx_tasks_work_request_deleted` (`work_request_id`,`is_deleted`)
ADD KEY `idx_tasks_status_deleted_start` (`status`,`is_deleted`,`start_date`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3806
ADD CONSTRAINT `tasks_ibfk_2` FOREIGN KEY (`task_type_id`) REFERENCES `task_type` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `tasks_ibfk_3` FOREIGN KEY (`work_request_id`) REFERENCES `work_requests` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `tasks_ibfk_4` FOREIGN KEY (`request_type_id`) REFERENCES `request_type` (`id`) ON DELETE CASCADE
```

## `task_assignments`

2,812 rows.

```sql
`id` int(11) NOT NULL
`task_id` int(11) NOT NULL
`user_id` int(11) NOT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `task_assignments_ibfk_1` (`task_id`)
ADD KEY `task_assignments_ibfk_2` (`user_id`)
ADD KEY `idx_task_assignments_task_user` (`task_id`,`user_id`)
ADD KEY `idx_task_assignments_user_task` (`user_id`,`task_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4542
ADD CONSTRAINT `task_assignments_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `task_assignments_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
```

## `task_dependencies`

0 rows.

```sql
`id` int(11) NOT NULL
`task_id` int(11) NOT NULL
`dependency_task_id` int(11) NOT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `task_dependencies_ibfk_1` (`task_id`)
ADD KEY `task_dependencies_ibfk_2` (`dependency_task_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=23
ADD CONSTRAINT `task_dependencies_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `task_dependencies_ibfk_2` FOREIGN KEY (`dependency_task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE
```

## `task_documents`

3,911 rows.

```sql
`id` int(11) NOT NULL
`task_assignment_id` int(11) NOT NULL
`document_name` varchar(255) NOT NULL
`document_path` varchar(500) NOT NULL
`document_type` varchar(255) DEFAULT NULL
`document_size` int(11) DEFAULT NULL
`version` varchar(10) DEFAULT 'V1'
`status` enum('uploading','uploaded','failed') DEFAULT 'uploading'
`review` enum('pending','approved','change_request') DEFAULT 'pending' COMMENT 'Document review status - pending, approved, or change_request'
`intimate_client` tinyint(1) DEFAULT 0 COMMENT '0=not shared with client, 1=shared with client for review'
`uploaded_at` timestamp NULL DEFAULT current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `task_documents_ibfk_1` (`task_assignment_id`)
ADD KEY `idx_task_documents_assignment` (`task_assignment_id`,`status`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5031
ADD CONSTRAINT `task_documents_ibfk_1` FOREIGN KEY (`task_assignment_id`) REFERENCES `task_assignments` (`id`) ON DELETE CASCADE
```

## `task_history`

12,683 rows.

```sql
`id` int(11) NOT NULL
`task_id` int(11) NOT NULL
`work_request_id` int(11) DEFAULT NULL
`action` varchar(100) NOT NULL
`actor_id` int(11) DEFAULT NULL
`actor_type` varchar(50) DEFAULT NULL
`actor_name` varchar(255) DEFAULT NULL
`actor_email` varchar(255) DEFAULT NULL
`previous_status` varchar(50) DEFAULT NULL
`new_status` varchar(50) DEFAULT NULL
`previous_review` varchar(50) DEFAULT NULL
`new_review` varchar(50) DEFAULT NULL
`previous_review_stage` varchar(50) DEFAULT NULL
`new_review_stage` varchar(50) DEFAULT NULL
`previous_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`previous_data`))
`changes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`changes`))
`next_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`next_data`))
`comments` text DEFAULT NULL
`related_user_id` int(11) DEFAULT NULL
`related_user_name` varchar(255) DEFAULT NULL
`assigned_to_user_id` int(11) DEFAULT NULL
`assigned_to_user_name` varchar(255) DEFAULT NULL
`related_issue_id` int(11) DEFAULT NULL
`created_at` datetime NOT NULL
`updated_at` datetime NOT NULL
ADD PRIMARY KEY (`id`)
ADD KEY `idx_task_history_task_id` (`task_id`)
ADD KEY `idx_task_history_work_request_id` (`work_request_id`)
ADD KEY `idx_task_history_actor_id` (`actor_id`)
ADD KEY `idx_task_history_created_at` (`created_at`)
ADD KEY `idx_task_history_related_user_id` (`related_user_id`)
ADD KEY `idx_task_history_assigned_to_user_id` (`assigned_to_user_id`)
ADD KEY `fk_task_history_related_issue_id` (`related_issue_id`)
ADD KEY `idx_task_history_task_action_created` (`task_id`,`action`,`created_at`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12797
ADD CONSTRAINT `fk_task_history_actor_id` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_task_history_assigned_to_user_id` FOREIGN KEY (`assigned_to_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_task_history_related_issue_id` FOREIGN KEY (`related_issue_id`) REFERENCES `issue_assignments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_task_history_related_user_id` FOREIGN KEY (`related_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_task_history_task_id` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
ADD CONSTRAINT `fk_task_history_work_request_id` FOREIGN KEY (`work_request_id`) REFERENCES `work_requests` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
```

## `task_project_reference`

312 rows.

```sql
`id` int(11) NOT NULL
`task_id` int(11) NOT NULL
`project_id` int(11) NOT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `task_project_reference_ibfk_1` (`task_id`)
ADD KEY `project_id` (`project_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=313
ADD CONSTRAINT `task_project_reference_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `task_type` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `task_project_reference_project` FOREIGN KEY (`project_id`) REFERENCES `project_type` (`id`)
```

## `task_review_history`

7,909 rows.

```sql
`id` int(11) NOT NULL
`task_id` int(11) NOT NULL
`reviewer_id` int(11) NOT NULL
`reviewer_type` enum('manager','project_manager') NOT NULL COMMENT 'manager=creative manager, project_manager=requester'
`action` enum('approved','change_request') NOT NULL COMMENT 'Review action taken'
`comments` text DEFAULT NULL COMMENT 'Review comments or change request details'
`previous_stage` varchar(50) DEFAULT NULL COMMENT 'Previous review stage'
`new_stage` varchar(50) DEFAULT NULL COMMENT 'New review stage after action'
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `task_review_history_reviewer` (`reviewer_id`)
ADD KEY `fk_task_history_relation` (`task_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8139
ADD CONSTRAINT `fk_task_history_relation` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
ADD CONSTRAINT `task_review_history_reviewer` FOREIGN KEY (`reviewer_id`) REFERENCES `users` (`id`)
```

## `task_type`

102 rows.

```sql
`id` int(11) NOT NULL
`task_type` varchar(100) NOT NULL
`description` text DEFAULT NULL
`quantification` varchar(100) DEFAULT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=103
```

## `users`

222 rows.

```sql
`id` int(11) NOT NULL
`name` varchar(100) DEFAULT NULL
`email` varchar(100) NOT NULL
`phone` varchar(15) DEFAULT NULL
`password` varchar(255) DEFAULT NULL
`department_id` int(11) DEFAULT NULL
`job_role_id` int(11) DEFAULT NULL
`location_id` int(11) DEFAULT NULL
`designation_id` int(11) DEFAULT NULL
`email_verified_status` tinyint(1) DEFAULT 0
`latest_verification_token` varchar(512) DEFAULT NULL
`account_status` enum('pending','active','inactive','locked','rejected','vacant') DEFAULT 'pending'
`last_login` datetime DEFAULT NULL
`login_attempts` int(11) DEFAULT 0
`lock_until` datetime DEFAULT NULL
`password_changed_at` datetime DEFAULT NULL
`password_expires_at` datetime DEFAULT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `users_ibfk_1` (`designation_id`)
ADD KEY `users_department` (`department_id`)
ADD KEY `users_localtion` (`job_role_id`)
ADD KEY `users_location` (`location_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=254
ADD CONSTRAINT `users_department` FOREIGN KEY (`department_id`) REFERENCES `department` (`id`)
ADD CONSTRAINT `users_ibfk_1` FOREIGN KEY (`designation_id`) REFERENCES `designation` (`id`) ON DELETE SET NULL
ADD CONSTRAINT `users_job_role` FOREIGN KEY (`job_role_id`) REFERENCES `job_role` (`id`)
ADD CONSTRAINT `users_localtion` FOREIGN KEY (`job_role_id`) REFERENCES `job_role` (`id`)
ADD CONSTRAINT `users_location` FOREIGN KEY (`location_id`) REFERENCES `location` (`id`)
```

## `user_divisions`

208 rows.

```sql
`id` int(11) NOT NULL
`user_id` int(11) NOT NULL
`division_id` int(11) NOT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `user_divisions_ibfk_1` (`user_id`)
ADD KEY `user_divisions_ibfk_2` (`division_id`)
ADD KEY `idx_user_divisions_user_division` (`user_id`,`division_id`)
ADD KEY `idx_user_divisions_division_user` (`division_id`,`user_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=243
ADD CONSTRAINT `user_divisions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `user_divisions_ibfk_2` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON DELETE CASCADE
```

## `weekly_report_states`

4 rows.

```sql
`id` int(11) NOT NULL
`division_id` int(11) NOT NULL
`state` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL
`updated_by` int(11) DEFAULT NULL
`created_at` datetime NOT NULL DEFAULT current_timestamp()
`updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD UNIQUE KEY `uq_weekly_report_states_division` (`division_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5
ADD CONSTRAINT `fk_weekly_report_states_division` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
```

## `work_medium`

0 rows.

```sql
`id` int(11) NOT NULL
`type` varchar(100) NOT NULL
`category` varchar(100) NOT NULL
`description` text DEFAULT NULL
`division_id` int(11) NOT NULL
`created_at` datetime NOT NULL
`updated_at` datetime NOT NULL
ADD PRIMARY KEY (`id`)
ADD KEY `division_id` (`division_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT
ADD CONSTRAINT `work_medium_ibfk_1` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE
```

## `work_reports`

4 rows.

```sql
`id` int(11) NOT NULL
`user_id` int(11) NOT NULL
`division_id` int(11) NOT NULL
`vertical` varchar(100) NOT NULL
`employee_name` varchar(100) NOT NULL
`work_name` text NOT NULL
`work_type` varchar(100) NOT NULL
`task_type_id` int(11) NOT NULL
`task_type` varchar(100) NOT NULL
`start_date` date NOT NULL
`end_date` date NOT NULL
`no_of_work` int(11) NOT NULL
`status` enum('Completed','Upcoming','Ongoing') NOT NULL
`remark` text NOT NULL
`created_at` timestamp NOT NULL DEFAULT current_timestamp()
`updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `work_reports_owner` (`user_id`,`id`)
ADD KEY `work_reports_division` (`division_id`,`id`)
ADD KEY `work_reports_dates` (`start_date`,`end_date`)
ADD KEY `fk_work_reports_task_type` (`task_type_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5
ADD CONSTRAINT `fk_work_reports_division` FOREIGN KEY (`division_id`) REFERENCES `division` (`id`) ON UPDATE CASCADE
ADD CONSTRAINT `fk_work_reports_task_type` FOREIGN KEY (`task_type_id`) REFERENCES `task_type` (`id`) ON UPDATE CASCADE
ADD CONSTRAINT `fk_work_reports_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON UPDATE CASCADE
```

## `work_requests`

2,194 rows.

```sql
`id` int(11) NOT NULL
`user_id` int(11) NOT NULL
`project_name` varchar(255) NOT NULL
`brand` varchar(100) DEFAULT NULL
`request_type_id` int(11) NOT NULL
`project_id` int(11) DEFAULT NULL
`description` text NOT NULL
`about_project` text DEFAULT NULL
`priority` enum('low','medium','high','critical') DEFAULT 'medium'
`status` enum('draft','pending','accepted','assigned','in_progress','completed','rejected','deferred','cancelled') DEFAULT 'pending'
`requested_at` datetime DEFAULT NULL
`remarks` text DEFAULT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
`notification_alert` int(11) NOT NULL DEFAULT 0
`is_deleted` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Soft delete flag - 0=active, 1=deleted'
ADD PRIMARY KEY (`id`)
ADD KEY `work_requests_ibfk_1` (`user_id`)
ADD KEY `work_requests_ibfk_2` (`request_type_id`)
ADD KEY `work_requests_ibfk_3` (`project_id`)
ADD KEY `idx_work_requests_notification_alert` (`notification_alert`)
ADD KEY `idx_work_requests_deleted_status` (`is_deleted`,`status`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3048
ADD CONSTRAINT `work_requests_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `work_requests_ibfk_2` FOREIGN KEY (`request_type_id`) REFERENCES `request_type` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `work_requests_ibfk_3` FOREIGN KEY (`project_id`) REFERENCES `project_type` (`id`) ON DELETE SET NULL
```

## `work_request_deferrals`

61 rows.

```sql
`id` int(11) NOT NULL
`work_request_id` int(11) NOT NULL
`manager_id` int(11) NOT NULL
`reason` enum('insufficient_details','incorrect_request_type') NOT NULL
`message` text DEFAULT NULL
`old_request_type_id` int(11) DEFAULT NULL
`new_request_type_id` int(11) DEFAULT NULL
`old_project_type_id` int(11) DEFAULT NULL
`new_project_type_id` int(11) DEFAULT NULL
`deferred_at` datetime NOT NULL DEFAULT current_timestamp()
`client_resubmitted_at` datetime DEFAULT NULL
`resubmitted_by_user_id` int(11) DEFAULT NULL
`resubmission_count` int(11) NOT NULL DEFAULT 0
`created_at` datetime NOT NULL DEFAULT current_timestamp()
`updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `idx_work_request_deferrals_work_request_id` (`work_request_id`)
ADD KEY `idx_work_request_deferrals_manager_id` (`manager_id`)
ADD KEY `idx_work_request_deferrals_resubmitted_by_user_id` (`resubmitted_by_user_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=64
ADD CONSTRAINT `fk_work_request_deferrals_manager_id` FOREIGN KEY (`manager_id`) REFERENCES `users` (`id`) ON UPDATE CASCADE
ADD CONSTRAINT `fk_work_request_deferrals_resubmitted_by_user_id` FOREIGN KEY (`resubmitted_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_work_request_deferrals_work_request_id` FOREIGN KEY (`work_request_id`) REFERENCES `work_requests` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
```

## `work_request_documents`

1,712 rows.

```sql
`id` int(11) NOT NULL
`work_request_id` int(11) NOT NULL
`document_name` varchar(255) NOT NULL
`document_path` varchar(500) NOT NULL
`document_type` varchar(255) DEFAULT NULL
`document_size` int(11) DEFAULT NULL
`status` enum('uploading','uploaded','failed') DEFAULT 'uploading'
`uploaded_at` timestamp NULL DEFAULT current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `work_request_documents_ibfk_1` (`work_request_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2359
ADD CONSTRAINT `work_request_documents_ibfk_1` FOREIGN KEY (`work_request_id`) REFERENCES `work_requests` (`id`) ON DELETE CASCADE
```

## `work_request_history`

9,277 rows.

```sql
`id` int(11) NOT NULL
`work_request_id` int(11) NOT NULL
`action` varchar(100) NOT NULL
`actor_id` int(11) DEFAULT NULL
`actor_type` varchar(50) DEFAULT NULL
`actor_name` varchar(255) DEFAULT NULL
`actor_email` varchar(255) DEFAULT NULL
`previous_status` varchar(50) DEFAULT NULL
`new_status` varchar(50) DEFAULT NULL
`previous_review` varchar(50) DEFAULT NULL
`new_review` varchar(50) DEFAULT NULL
`previous_review_stage` varchar(50) DEFAULT NULL
`new_review_stage` varchar(50) DEFAULT NULL
`previous_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`previous_data`))
`changes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`changes`))
`next_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`next_data`))
`comments` text DEFAULT NULL
`related_user_id` int(11) DEFAULT NULL
`related_user_name` varchar(255) DEFAULT NULL
`related_manager_id` int(11) DEFAULT NULL
`related_task_id` int(11) DEFAULT NULL
`related_issue_id` int(11) DEFAULT NULL
`created_at` datetime NOT NULL
`updated_at` datetime NOT NULL
ADD PRIMARY KEY (`id`)
ADD KEY `idx_work_request_history_work_request_id` (`work_request_id`)
ADD KEY `idx_work_request_history_actor_id` (`actor_id`)
ADD KEY `idx_work_request_history_created_at` (`created_at`)
ADD KEY `idx_work_request_history_related_user_id` (`related_user_id`)
ADD KEY `idx_work_request_history_related_manager_id` (`related_manager_id`)
ADD KEY `fk_work_request_history_related_task_id` (`related_task_id`)
ADD KEY `fk_work_request_history_related_issue_id` (`related_issue_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9374
ADD CONSTRAINT `fk_work_request_history_actor_id` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_work_request_history_related_issue_id` FOREIGN KEY (`related_issue_id`) REFERENCES `issue_assignments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_work_request_history_related_manager_id` FOREIGN KEY (`related_manager_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_work_request_history_related_task_id` FOREIGN KEY (`related_task_id`) REFERENCES `tasks` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_work_request_history_related_user_id` FOREIGN KEY (`related_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
ADD CONSTRAINT `fk_work_request_history_work_request_id` FOREIGN KEY (`work_request_id`) REFERENCES `work_requests` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
```

## `work_request_managers`

2,308 rows.

```sql
`id` int(11) NOT NULL
`work_request_id` int(11) NOT NULL
`manager_id` int(11) NOT NULL
`created_at` timestamp NULL DEFAULT current_timestamp()
`updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
ADD PRIMARY KEY (`id`)
ADD KEY `work_request_managers_ibfk_1` (`work_request_id`)
ADD KEY `work_request_managers_ibfk_2` (`manager_id`)
ADD KEY `idx_wrm_manager_request` (`manager_id`,`work_request_id`)
ADD KEY `idx_wrm_request_manager` (`work_request_id`,`manager_id`)
MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3523
ADD CONSTRAINT `work_request_managers_ibfk_1` FOREIGN KEY (`work_request_id`) REFERENCES `work_requests` (`id`) ON DELETE CASCADE
ADD CONSTRAINT `work_request_managers_ibfk_2` FOREIGN KEY (`manager_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
```
