CREATE TABLE `export_history` (
	`id` varchar(32) NOT NULL,
	`user_id` varchar(32) NOT NULL DEFAULT '',
	`format` enum('pdf','csv') NOT NULL,
	`preset` varchar(50) NOT NULL DEFAULT 'custom',
	`sections` text NOT NULL,
	`period` varchar(10) NOT NULL,
	`file_path` varchar(500) NOT NULL,
	`checksum` varchar(64),
	`warnings` text,
	`created_at` timestamp(3) NOT NULL,
	CONSTRAINT `export_history_id` PRIMARY KEY(`id`)
);
