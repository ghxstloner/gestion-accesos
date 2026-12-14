-- AI assistant provider configuration (API keys are AES-256-GCM encrypted).
ALTER TABLE `system_settings`
  ADD COLUMN `ai_default_provider` VARCHAR(16) NOT NULL DEFAULT 'ANTHROPIC',
  ADD COLUMN `anthropic_api_key` VARCHAR(1024) NULL,
  ADD COLUMN `anthropic_model` VARCHAR(100) NULL,
  ADD COLUMN `openai_api_key` VARCHAR(1024) NULL,
  ADD COLUMN `openai_model` VARCHAR(100) NULL,
  ADD COLUMN `gemini_api_key` VARCHAR(1024) NULL,
  ADD COLUMN `gemini_model` VARCHAR(100) NULL;
