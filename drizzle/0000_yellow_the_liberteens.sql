CREATE TABLE `boards` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`updated` integer NOT NULL,
	`preview` text,
	`previewRevision` integer,
	`archived` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
--> statement-breakpoint
CREATE TABLE `items` (
	`owner` text NOT NULL,
	`board` text NOT NULL,
	`id` text NOT NULL,
	`body` text NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`owner`, `board`, `id`)
);
--> statement-breakpoint
CREATE TABLE `messages` (
	`owner` text NOT NULL,
	`board` text NOT NULL,
	`id` text NOT NULL,
	`role` text NOT NULL,
	`message` text NOT NULL,
	`created` integer NOT NULL,
	`context` text,
	`target` text,
	`replyTo` text,
	`answered` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner`, `board`, `id`)
);
--> statement-breakpoint
CREATE INDEX `inbox` ON `messages` (`owner`,`role`,`answered`,`created`);