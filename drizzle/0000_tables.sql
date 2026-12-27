CREATE TABLE `articles` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`import_id` text NOT NULL,
	`import_title` text NOT NULL,
	`story_id` text NOT NULL,
	`position` integer NOT NULL,
	`started_at` integer,
	`article` text NOT NULL,
	`pictures` text NOT NULL,
	`work` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `articles_importId_storyId_unique` ON `articles` (`import_id`,`story_id`);--> statement-breakpoint
CREATE TABLE `drafts` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`article_id` text,
	`reel_id` text,
	`updated_at` integer NOT NULL,
	`saved_by` text,
	`content` text NOT NULL,
	FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `drafts_articleId_reelId_unique` ON `drafts` (`article_id`,`reel_id`);--> statement-breakpoint
CREATE TABLE `reels` (
	`article_id` text NOT NULL,
	`id` text NOT NULL,
	`position` integer NOT NULL,
	`angle` text NOT NULL,
	`work` text,
	`suggestion` text,
	`selected_at` integer,
	PRIMARY KEY(`article_id`, `id`),
	FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reels_articleId_position_unique` ON `reels` (`article_id`,`position`);--> statement-breakpoint
CREATE TABLE `speech` (
	`id` text PRIMARY KEY NOT NULL,
	`text` text NOT NULL,
	`url` text NOT NULL,
	`seconds` real NOT NULL,
	`word_starts` text NOT NULL
);
