CREATE TABLE IF NOT EXISTS `cash_transactions` (
  `id`          VARCHAR(32)   NOT NULL,
  `user_id`     VARCHAR(32)   NOT NULL,
  `amount`      DOUBLE        NOT NULL,
  `description` TEXT,
  `category_id` VARCHAR(32),
  `date`        TIMESTAMP(3)  NOT NULL,
  `created_at`  TIMESTAMP(3)  NOT NULL,
  PRIMARY KEY (`id`)
);
