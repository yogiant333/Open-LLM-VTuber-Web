import {
  Box,
  Button,
  createListCollection,
  HStack,
  Input,
  Text,
  VStack,
} from "@chakra-ui/react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  SelectContent,
  SelectItem,
  SelectRoot,
  SelectTrigger,
  SelectValueText,
} from "@/components/ui/select";
import {
  DrawerBackdrop,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerRoot,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Switch } from "@/components/ui/switch";
import { useAvatarRenderer } from "@/context/avatar-renderer-context";
import type { ModelInfo } from "@/context/live2d-config-context";
import {
  useLive2DConfig,
  writeLive2DModelOverride,
} from "@/context/live2d-config-context";
import { useWebSocket } from "@/context/websocket-context";
import type { LiveTalkingConfig, Ue5Config } from "@/types/avatar-renderer";
import { getErrorMessage } from "@/utils/avatar-audio";

interface DigitalHumanSettingsProps {
  children?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

type TestResult = {
  type: "success" | "error";
  message: string;
} | null;

type RuntimeTtsConfig = {
  tts_model: string;
  providers: string[];
  config: Record<string, string | number | boolean | null>;
  provider_configs: Record<
    string,
    Record<string, string | number | boolean | null>
  >;
};

type Live2DModelOption = {
  name: string;
  model_path: string;
  avatar?: string | null;
};

type LiveTalkingAvatarOption = {
  id: string;
  name: string;
  preview?: string;
};

type TtsField = {
  key: string;
  type?: "text" | "number" | "boolean";
};

const TTS_FIELD_LABELS: Record<string, string> = {
  api_name: "API Name",
  api_url: "API URL",
  base_url: "Base URL",
  batch_size: "Batch Size",
  client_url: "Client URL",
  cfg_value: "CFG Value",
  control: "Control",
  default_model: "Model",
  default_voice: "Voice",
  emotion: "Emotion",
  file_extension: "File Extension",
  gain: "Gain",
  gender: "Gender",
  inference_timesteps: "Inference Steps",
  instruct_text: "Instruct Text",
  language: "Language",
  length_scale: "Length Scale",
  max_num_sentences: "Max Sentences",
  media_type: "Media Type",
  mode: "Mode",
  mode_checkbox_group: "Mode",
  model: "Model",
  model_id: "Model ID",
  model_path: "Model Path",
  noise_scale: "Noise Scale",
  noise_w: "Noise W",
  normalize_audio: "Normalize Audio",
  output_format: "Output Format",
  pitch: "Pitch",
  prompt_lang: "Prompt Language",
  prompt_text: "Prompt Text",
  prompt_wav: "Prompt WAV",
  prompt_wav_path: "Prompt WAV",
  prompt_wav_record_url: "Prompt Record URL",
  prompt_wav_upload: "Prompt Audio",
  prompt_wav_upload_url: "Prompt Audio URL",
  provider: "Provider",
  proxy: "Proxy",
  ref_audio_path: "Reference Audio",
  reference_wav_path: "Reference WAV",
  response_format: "Format",
  retry_badcase: "Retry Badcase",
  sample_rate: "Sample Rate",
  seed: "Seed",
  sid: "Speaker ID",
  similarity_boost: "Similarity Boost",
  sft_dropdown: "SFT Voice",
  speaker_id: "Speaker ID",
  speaker_wav: "Speaker WAV",
  spk_id: "Speaker ID",
  speed: "Speed",
  stability: "Stability",
  stream: "Stream",
  streaming_mode: "Streaming",
  style: "Style",
  text_lang: "Text Language",
  text_split_method: "Split Method",
  timeout: "Timeout",
  tts_rule_fsts: "Rule FSTs",
  use_cuda: "Use CUDA",
  use_speaker_boost: "Speaker Boost",
  vits_data_dir: "VITS Data Dir",
  vits_dict_dir: "VITS Dict Dir",
  vits_lexicon: "VITS Lexicon",
  vits_model: "VITS Model",
  vits_tokens: "VITS Tokens",
  voice: "Voice",
  voice_id: "Voice ID",
  volume: "Volume",
};

const TTS_PROVIDER_FIELDS: Record<string, TtsField[]> = {
  edge_tts: [{ key: "voice" }, { key: "proxy" }],
  openai_tts: [
    { key: "model" },
    { key: "voice" },
    { key: "base_url" },
    { key: "file_extension" },
  ],
  siliconflow_tts: [
    { key: "api_url" },
    { key: "default_model" },
    { key: "default_voice" },
    { key: "sample_rate", type: "number" },
    { key: "response_format" },
    { key: "stream", type: "boolean" },
    { key: "speed", type: "number" },
    { key: "gain", type: "number" },
  ],
  cosyvoice_tts: [
    { key: "client_url" },
    { key: "mode_checkbox_group" },
    { key: "sft_dropdown" },
    { key: "prompt_text" },
    { key: "prompt_wav_upload_url" },
    { key: "prompt_wav_record_url" },
    { key: "instruct_text" },
    { key: "seed", type: "number" },
    { key: "api_name" },
  ],
  cosyvoice2_tts: [
    { key: "client_url" },
    { key: "mode_checkbox_group" },
    { key: "sft_dropdown" },
    { key: "prompt_text" },
    { key: "prompt_wav_upload_url" },
    { key: "prompt_wav_record_url" },
    { key: "instruct_text" },
    { key: "stream", type: "boolean" },
    { key: "seed", type: "number" },
    { key: "speed", type: "number" },
    { key: "api_name" },
  ],
  cosyvoice3_tts: [
    { key: "base_url" },
    { key: "mode" },
    { key: "spk_id" },
    { key: "prompt_text" },
    { key: "prompt_wav" },
    { key: "instruct_text" },
    { key: "sample_rate", type: "number" },
    { key: "timeout", type: "number" },
  ],
  voxcpm2_tts: [
    { key: "base_url" },
    { key: "control" },
    { key: "prompt_wav_path" },
    { key: "prompt_text" },
    { key: "reference_wav_path" },
    { key: "cfg_value", type: "number" },
    { key: "inference_timesteps", type: "number" },
    { key: "normalize", type: "boolean" },
    { key: "denoise", type: "boolean" },
    { key: "retry_badcase", type: "boolean" },
    { key: "sample_rate", type: "number" },
    { key: "timeout", type: "number" },
  ],
  x_tts: [{ key: "api_url" }, { key: "speaker_wav" }, { key: "language" }],
  gpt_sovits_tts: [
    { key: "api_url" },
    { key: "text_lang" },
    { key: "ref_audio_path" },
    { key: "prompt_lang" },
    { key: "prompt_text" },
    { key: "text_split_method" },
    { key: "batch_size" },
    { key: "media_type" },
    { key: "streaming_mode" },
  ],
  piper_tts: [
    { key: "model_path" },
    { key: "speaker_id", type: "number" },
    { key: "length_scale", type: "number" },
    { key: "noise_scale", type: "number" },
    { key: "noise_w", type: "number" },
    { key: "volume", type: "number" },
    { key: "normalize_audio", type: "boolean" },
    { key: "use_cuda", type: "boolean" },
  ],
};

function sanitizeLiveTalkingConfig(
  config: LiveTalkingConfig,
): LiveTalkingConfig {
  return {
    serviceUrl: config.serviceUrl.trim(),
    avatarId: config.avatarId.trim(),
    useStun: config.useStun,
  };
}

function sanitizeUe5Config(config: Ue5Config): Ue5Config {
  return {
    pixelStreamingUrl: config.pixelStreamingUrl.trim(),
    websocketUrl: config.websocketUrl.trim(),
    username: config.username.trim() || "User",
  };
}

function buildModelInfoFromOption(
  option: Live2DModelOption,
  baseUrl: string,
): ModelInfo {
  const modelUrl = option.model_path.startsWith("http")
    ? option.model_path
    : `${baseUrl}/${option.model_path}`;

  return {
    name: option.name,
    url: modelUrl,
    kScale: 0.25,
    initialXshift: 0,
    initialYshift: 0,
    emotionMap: {},
    pointerInteractive: true,
    scrollToResize: true,
  };
}

function sanitizeTtsConfig(config: RuntimeTtsConfig): RuntimeTtsConfig {
  const fields = TTS_PROVIDER_FIELDS[config.tts_model] ?? [];
  const nextProviderConfig = {
    ...(config.provider_configs[config.tts_model] ?? {}),
  };
  const nextConfig = fields.reduce<
    Record<string, string | number | boolean | null>
  >((result, field) => {
    const value = nextProviderConfig[field.key];
    if (field.type === "number") {
      const numericValue = Number(value);
      result[field.key] = Number.isFinite(numericValue) ? numericValue : 0;
      return result;
    }

    result[field.key] = typeof value === "string" ? value.trim() : value;
    return result;
  }, {});

  return {
    ...config,
    config: nextConfig,
    provider_configs: {
      ...config.provider_configs,
      [config.tts_model]: nextConfig,
    },
  };
}

function SettingsField({
  label,
  children,
  helper,
}: {
  label: string;
  children: ReactNode;
  helper?: string;
}) {
  return (
    <VStack align="stretch" gap="1.5" minW="0">
      <Text
        fontSize="sm"
        fontWeight="medium"
        color="gray.700"
        overflowWrap="anywhere"
      >
        {label}
      </Text>
      {children}
      {helper && (
        <Text
          fontSize="xs"
          color="gray.500"
          lineHeight="1.4"
          overflowWrap="anywhere"
        >
          {helper}
        </Text>
      )}
    </VStack>
  );
}

function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <VStack
      align="stretch"
      gap="4"
      minW="0"
      p="4"
      border="1px solid"
      borderColor="gray.200"
      borderRadius="8px"
      bg="white"
    >
      <Text fontWeight="semibold" color="gray.800" overflowWrap="anywhere">
        {title}
      </Text>
      {children}
    </VStack>
  );
}

export function DigitalHumanSettings({
  children,
  open,
  onOpenChange,
}: DigitalHumanSettingsProps) {
  const { t } = useTranslation();
  const {
    liveTalking,
    ue5,
    mode,
    status,
    statusMessage,
    setLiveTalkingConfig,
    setUe5Config,
    connectLiveTalking,
  } = useAvatarRenderer();
  const { modelInfo, setModelInfo } = useLive2DConfig();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const [draftLiveTalking, setDraftLiveTalking] =
    useState<LiveTalkingConfig>(liveTalking);
  const [draftUe5, setDraftUe5] = useState<Ue5Config>(ue5);
  const [isTesting, setIsTesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingTts, setIsLoadingTts] = useState(false);
  const [isLoadingLive2DModels, setIsLoadingLive2DModels] = useState(false);
  const [isLoadingLiveTalkingAvatars, setIsLoadingLiveTalkingAvatars] =
    useState(false);
  const [testResult, setTestResult] = useState<TestResult>(null);
  const [ttsResult, setTtsResult] = useState<TestResult>(null);
  const [live2DModels, setLive2DModels] = useState<Live2DModelOption[]>([]);
  const [liveTalkingAvatars, setLiveTalkingAvatars] = useState<
    LiveTalkingAvatarOption[]
  >([]);
  const [draftLive2DModelPath, setDraftLive2DModelPath] = useState("");
  const [draftTtsConfig, setDraftTtsConfig] = useState<RuntimeTtsConfig | null>(
    null,
  );
  const liveTalkingRestoreConfigRef = useRef<LiveTalkingConfig | null>(null);
  const wasOpenRef = useRef(isOpen);
  const testRunRef = useRef(0);
  const { baseUrl, reconnect } = useWebSocket();

  const ttsProviderCollection = createListCollection({
    items: (draftTtsConfig?.providers ?? []).map((provider) => ({
      label: provider,
      value: provider,
    })),
  });

  const live2DModelCollection = createListCollection({
    items: live2DModels.map((item) => ({
      label: item.name,
      value: item.model_path,
    })),
  });

  const liveTalkingAvatarCollection = createListCollection({
    items: liveTalkingAvatars.map((item) => ({
      label: item.name || item.id,
      value: item.id,
    })),
  });

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = isOpen;

    if (!isOpen) {
      return;
    }

    if (wasOpen) {
      return;
    }

    setDraftLiveTalking(liveTalking);
    setDraftUe5(ue5);
    setDraftLive2DModelPath("");
    setTestResult(null);
    liveTalkingRestoreConfigRef.current = null;
  }, [isOpen, liveTalking, ue5]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let cancelled = false;
    setIsLoadingLive2DModels(true);

    fetch(`${baseUrl}/live2d-models/info`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await response.text());
        }
        return response.json() as Promise<{ characters?: Live2DModelOption[] }>;
      })
      .then((payload) => {
        if (cancelled) {
          return;
        }

        const models = payload.characters ?? [];
        setLive2DModels(models);
        const currentPath = models.find((item) => {
          const fullPath = item.model_path.startsWith("http")
            ? item.model_path
            : `${baseUrl}/${item.model_path}`;
          return fullPath === modelInfo?.url;
        })?.model_path;
        setDraftLive2DModelPath(currentPath ?? models[0]?.model_path ?? "");
      })
      .catch((error) => {
        if (!cancelled) {
          console.error("Failed to load Live2D models:", error);
          setLive2DModels([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingLive2DModels(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [baseUrl, isOpen, modelInfo?.url]);

  useEffect(() => {
    if (!isOpen || !draftLiveTalking.serviceUrl.trim()) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setIsLoadingLiveTalkingAvatars(true);
      fetch(`${draftLiveTalking.serviceUrl.trim()}/avatars`, {
        signal: controller.signal,
      })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(await response.text());
          }
          return response.json() as Promise<{
            data?: LiveTalkingAvatarOption[];
          }>;
        })
        .then((payload) => {
          setLiveTalkingAvatars(payload.data ?? []);
        })
        .catch((error) => {
          if (!(error instanceof DOMException && error.name === "AbortError")) {
            console.error("Failed to load LiveTalking avatars:", error);
            setLiveTalkingAvatars([]);
          }
        })
        .finally(() => setIsLoadingLiveTalkingAvatars(false));
    }, 300);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [draftLiveTalking.serviceUrl, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let cancelled = false;
    setIsLoadingTts(true);
    setTtsResult(null);

    fetch(`${baseUrl}/api/runtime/tts-config`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await response.text());
        }
        return response.json() as Promise<RuntimeTtsConfig>;
      })
      .then((config) => {
        if (!cancelled) {
          setDraftTtsConfig(config);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setTtsResult({
            type: "error",
            message: t("console.settings.ttsLoadError", {
              message: getErrorMessage(error),
            }),
          });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingTts(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [baseUrl, isOpen, t]);

  const setPanelOpen = (nextOpen: boolean) => {
    if (open === undefined) {
      setInternalOpen(nextOpen);
    }

    onOpenChange?.(nextOpen);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setTtsResult(null);

    try {
      if (draftTtsConfig) {
        const nextTtsConfig = sanitizeTtsConfig(draftTtsConfig);
        const response = await fetch(`${baseUrl}/api/runtime/tts-config`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tts_model: nextTtsConfig.tts_model,
            config: nextTtsConfig.config,
          }),
        });

        if (!response.ok) {
          throw new Error(await response.text());
        }
      }

      const selectedLive2DModel = live2DModels.find(
        (item) => item.model_path === draftLive2DModelPath,
      );
      if (selectedLive2DModel) {
        const nextModelInfo = buildModelInfoFromOption(
          selectedLive2DModel,
          baseUrl,
        );
        writeLive2DModelOverride(nextModelInfo);
        setModelInfo(nextModelInfo);
      }

      setLiveTalkingConfig(sanitizeLiveTalkingConfig(draftLiveTalking));
      setUe5Config(sanitizeUe5Config(draftUe5));
      liveTalkingRestoreConfigRef.current = null;
      reconnect();
      setPanelOpen(false);
    } catch (error) {
      setTtsResult({
        type: "error",
        message: t("console.settings.ttsSaveError", {
          message: getErrorMessage(error),
        }),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    testRunRef.current += 1;
    setIsTesting(false);

    if (liveTalkingRestoreConfigRef.current) {
      setLiveTalkingConfig(liveTalkingRestoreConfigRef.current);
    }

    setDraftLiveTalking(liveTalking);
    setDraftUe5(ue5);
    setTestResult(null);
    liveTalkingRestoreConfigRef.current = null;
    setPanelOpen(false);
  };

  const handleTestLiveTalking = async () => {
    const testRun = testRunRef.current + 1;
    testRunRef.current = testRun;
    const nextConfig = sanitizeLiveTalkingConfig(draftLiveTalking);
    setIsTesting(true);
    setTestResult(null);

    try {
      liveTalkingRestoreConfigRef.current =
        liveTalkingRestoreConfigRef.current ?? liveTalking;
      setLiveTalkingConfig(nextConfig);
      await connectLiveTalking();
      if (testRunRef.current !== testRun) {
        return;
      }

      setTestResult({
        type: "success",
        message: t("console.settings.testSuccess"),
      });
    } catch (error) {
      if (testRunRef.current !== testRun) {
        return;
      }

      const message = getErrorMessage(error);
      console.error("LiveTalking test connection failed:", error);
      setTestResult({
        type: "error",
        message: t("console.settings.testError", { message }),
      });
    } finally {
      if (testRunRef.current === testRun) {
        setIsTesting(false);
      }
    }
  };

  return (
    <DrawerRoot
      open={isOpen}
      onOpenChange={(details) => {
        if (details.open) {
          setPanelOpen(true);
          return;
        }

        handleCancel();
      }}
      placement="end"
    >
      <DrawerBackdrop />
      {children && <DrawerTrigger asChild>{children}</DrawerTrigger>}
      <DrawerContent
        w="full"
        maxW={{ base: "100%", md: "440px" }}
        maxH="100dvh"
        display="flex"
        flexDirection="column"
      >
        <DrawerHeader borderBottom="1px solid" borderColor="gray.100" pr="12">
          <DrawerTitle overflowWrap="anywhere">
            {t("console.settings.title")}
          </DrawerTitle>
          <DrawerCloseTrigger />
        </DrawerHeader>

        <DrawerBody p="0" flex="1" minH="0" overflowY="auto">
          <VStack align="stretch" gap="4" minW="0" p="4" pb="8" bg="gray.50">
            <SettingsSection title="Live2D">
              <SettingsField
                label={t("console.settings.live2dModel")}
                helper={t("console.settings.live2dModelHelper")}
              >
                <SelectRoot
                  collection={live2DModelCollection}
                  value={draftLive2DModelPath ? [draftLive2DModelPath] : []}
                  onValueChange={(details) => {
                    setDraftLive2DModelPath(details.value[0] ?? "");
                  }}
                >
                  <SelectTrigger bg="white">
                    <SelectValueText
                      placeholder={t("console.settings.live2dModel")}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {live2DModelCollection.items.map((item) => (
                      <SelectItem key={item.value} item={item}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </SelectRoot>
              </SettingsField>
              {isLoadingLive2DModels && (
                <Text fontSize="xs" color="gray.500">
                  {t("console.settings.loadingOptions")}
                </Text>
              )}
              <Text
                fontSize="sm"
                color="gray.600"
                lineHeight="1.5"
                overflowWrap="anywhere"
              >
                {t("console.settings.live2dDescription", { mode, status })}
              </Text>
              <Text
                fontSize="xs"
                color="gray.500"
                lineHeight="1.4"
                overflowWrap="anywhere"
              >
                {statusMessage}
              </Text>
            </SettingsSection>

            <SettingsSection title="LiveTalking">
              <SettingsField label={t("console.settings.serviceUrl")}>
                <Input
                  value={draftLiveTalking.serviceUrl}
                  onChange={(event) =>
                    setDraftLiveTalking((current) => ({
                      ...current,
                      serviceUrl: event.target.value,
                    }))
                  }
                  placeholder="http://localhost:8010"
                  bg="white"
                  minW="0"
                  w="100%"
                />
              </SettingsField>

              <SettingsField label={t("console.settings.avatarId")}>
                {liveTalkingAvatars.length > 0 ? (
                  <SelectRoot
                    collection={liveTalkingAvatarCollection}
                    value={
                      draftLiveTalking.avatarId
                        ? [draftLiveTalking.avatarId]
                        : []
                    }
                    onValueChange={(details) =>
                      setDraftLiveTalking((current) => ({
                        ...current,
                        avatarId: details.value[0] ?? current.avatarId,
                      }))
                    }
                  >
                    <SelectTrigger bg="white">
                      <SelectValueText
                        placeholder={t("console.settings.avatarId")}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {liveTalkingAvatarCollection.items.map((item) => (
                        <SelectItem key={item.value} item={item}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </SelectRoot>
                ) : (
                  <Input
                    value={draftLiveTalking.avatarId}
                    onChange={(event) =>
                      setDraftLiveTalking((current) => ({
                        ...current,
                        avatarId: event.target.value,
                      }))
                    }
                    placeholder="wav2lip256_avatar1"
                    bg="white"
                    minW="0"
                    w="100%"
                  />
                )}
                {isLoadingLiveTalkingAvatars && (
                  <Text fontSize="xs" color="gray.500">
                    {t("console.settings.loadingOptions")}
                  </Text>
                )}
              </SettingsField>

              <HStack justify="space-between" align="center" gap="4" minW="0">
                <Box minW="0">
                  <Text
                    fontSize="sm"
                    fontWeight="medium"
                    color="gray.700"
                    overflowWrap="anywhere"
                  >
                    {t("console.settings.useStun")}
                  </Text>
                  <Text
                    fontSize="xs"
                    color="gray.500"
                    lineHeight="1.4"
                    overflowWrap="anywhere"
                  >
                    {t("console.settings.useStunHelper")}
                  </Text>
                </Box>
                <Switch
                  checked={draftLiveTalking.useStun}
                  onCheckedChange={(details) =>
                    setDraftLiveTalking((current) => ({
                      ...current,
                      useStun: details.checked,
                    }))
                  }
                  flexShrink="0"
                />
              </HStack>

              <VStack align="stretch" gap="2" minW="0">
                <Button
                  colorPalette="teal"
                  variant="outline"
                  loading={isTesting || status === "connecting"}
                  loadingText={t("console.settings.testLoading")}
                  onClick={handleTestLiveTalking}
                  whiteSpace="normal"
                  lineHeight="1.2"
                >
                  {t("console.settings.testConnection")}
                </Button>
                {testResult && (
                  <Text
                    fontSize="sm"
                    color={testResult.type === "error" ? "red.600" : "teal.700"}
                    lineHeight="1.4"
                    overflowWrap="anywhere"
                  >
                    {testResult.message}
                  </Text>
                )}
              </VStack>
            </SettingsSection>

            <SettingsSection title="UE5 Pixel Streaming">
              <SettingsField
                label={t("console.settings.pixelStreamingUrl")}
                helper={t("console.settings.pixelStreamingHelper")}
              >
                <Input
                  value={draftUe5.pixelStreamingUrl}
                  onChange={(event) =>
                    setDraftUe5((current) => ({
                      ...current,
                      pixelStreamingUrl: event.target.value,
                    }))
                  }
                  placeholder="http://127.0.0.1:80"
                  bg="white"
                  minW="0"
                  w="100%"
                />
              </SettingsField>
              <SettingsField
                label={t("console.settings.ueWebSocketUrl")}
                helper={t("console.settings.ueWebSocketHelper")}
              >
                <Input
                  value={draftUe5.websocketUrl}
                  onChange={(event) =>
                    setDraftUe5((current) => ({
                      ...current,
                      websocketUrl: event.target.value,
                    }))
                  }
                  placeholder="ws://127.0.0.1:10002"
                  bg="white"
                  minW="0"
                  w="100%"
                />
              </SettingsField>
              <SettingsField
                label={t("console.settings.ueUsername")}
                helper={t("console.settings.ueUsernameHelper")}
              >
                <Input
                  value={draftUe5.username}
                  onChange={(event) =>
                    setDraftUe5((current) => ({
                      ...current,
                      username: event.target.value,
                    }))
                  }
                  placeholder="User"
                  bg="white"
                  minW="0"
                  w="100%"
                />
              </SettingsField>
            </SettingsSection>

            <SettingsSection title={t("console.settings.ttsSection")}>
              {isLoadingTts && (
                <Text fontSize="sm" color="gray.500">
                  {t("console.settings.ttsLoading")}
                </Text>
              )}

              {draftTtsConfig && (
                <>
                  <SettingsField
                    label={t("console.settings.ttsProvider")}
                    helper={t("console.settings.ttsProviderHelper")}
                  >
                    <SelectRoot
                      collection={ttsProviderCollection}
                      value={[draftTtsConfig.tts_model]}
                      onValueChange={(details) => {
                        const nextProvider = details.value[0];
                        if (!nextProvider) {
                          return;
                        }

                        setDraftTtsConfig(
                          (current) =>
                            current && {
                              ...current,
                              tts_model: nextProvider,
                              config:
                                current.provider_configs[nextProvider] ?? {},
                            },
                        );
                      }}
                    >
                      <SelectTrigger bg="white">
                        <SelectValueText
                          placeholder={t("console.settings.ttsProvider")}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {ttsProviderCollection.items.map((provider) => (
                          <SelectItem key={provider.value} item={provider}>
                            {provider.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </SelectRoot>
                  </SettingsField>

                  {(TTS_PROVIDER_FIELDS[draftTtsConfig.tts_model] ?? []).map(
                    (field) => {
                      const providerConfig =
                        draftTtsConfig.provider_configs[
                          draftTtsConfig.tts_model
                        ] ?? {};
                      const value = providerConfig[field.key];
                      const label = TTS_FIELD_LABELS[field.key] ?? field.key;

                      if (field.type === "boolean") {
                        return (
                          <HStack
                            key={field.key}
                            justify="space-between"
                            align="center"
                            gap="4"
                          >
                            <Text
                              fontSize="sm"
                              fontWeight="medium"
                              color="gray.700"
                            >
                              {label}
                            </Text>
                            <Switch
                              checked={Boolean(value)}
                              onCheckedChange={(details) =>
                                setDraftTtsConfig((current) => {
                                  if (!current) {
                                    return current;
                                  }

                                  return {
                                    ...current,
                                    provider_configs: {
                                      ...current.provider_configs,
                                      [current.tts_model]: {
                                        ...(current.provider_configs[
                                          current.tts_model
                                        ] ?? {}),
                                        [field.key]: details.checked,
                                      },
                                    },
                                  };
                                })
                              }
                            />
                          </HStack>
                        );
                      }

                      return (
                        <SettingsField key={field.key} label={label}>
                          <Input
                            type={field.type === "number" ? "number" : "text"}
                            value={String(value ?? "")}
                            onChange={(event) =>
                              setDraftTtsConfig((current) => {
                                if (!current) {
                                  return current;
                                }

                                return {
                                  ...current,
                                  provider_configs: {
                                    ...current.provider_configs,
                                    [current.tts_model]: {
                                      ...(current.provider_configs[
                                        current.tts_model
                                      ] ?? {}),
                                      [field.key]: event.target.value,
                                    },
                                  },
                                };
                              })
                            }
                            bg="white"
                            minW="0"
                            w="100%"
                          />
                        </SettingsField>
                      );
                    },
                  )}

                  {!TTS_PROVIDER_FIELDS[draftTtsConfig.tts_model] && (
                    <Text fontSize="sm" color="gray.500" lineHeight="1.5">
                      {t("console.settings.ttsUnsupported")}
                    </Text>
                  )}
                </>
              )}

              {ttsResult && (
                <Text
                  fontSize="sm"
                  color={ttsResult.type === "error" ? "red.600" : "teal.700"}
                  lineHeight="1.4"
                  overflowWrap="anywhere"
                >
                  {ttsResult.message}
                </Text>
              )}
            </SettingsSection>
          </VStack>
        </DrawerBody>

        <DrawerFooter
          borderTop="1px solid"
          borderColor="gray.100"
          gap="2"
          flexWrap="wrap"
          flexShrink="0"
        >
          <Button variant="outline" onClick={handleCancel}>
            {t("common.cancel")}
          </Button>
          <Button colorPalette="teal" onClick={handleSave} loading={isSaving}>
            {t("common.save")}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </DrawerRoot>
  );
}

export default DigitalHumanSettings;
