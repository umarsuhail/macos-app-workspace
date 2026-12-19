ALTER TABLE `images` ADD `width` integer;--> statement-breakpoint
ALTER TABLE `images` ADD `height` integer;--> statement-breakpoint
ALTER TABLE `images` ADD `favorite` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `images` ADD `tags` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `images` ADD `hash` text;--> statement-breakpoint
CREATE INDEX `images_project_hash` ON `images` (`project_id`,`hash`);