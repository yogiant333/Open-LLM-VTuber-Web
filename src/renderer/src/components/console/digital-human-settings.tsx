import {
  Box,
  Button,
  HStack,
  Input,
  Text,
  VStack,
} from '@chakra-ui/react';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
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
} from '@/components/ui/drawer';
import { Switch } from '@/components/ui/switch';
import { useAvatarRenderer } from '@/context/avatar-renderer-context';
import type { LiveTalkingConfig, Ue5Config } from '@/types/avatar-renderer';
import { getErrorMessage } from '@/utils/avatar-audio';

interface DigitalHumanSettingsProps {
  children?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

type TestResult = {
  type: 'success' | 'error';
  message: string;
} | null;

function sanitizeLiveTalkingConfig(config: LiveTalkingConfig): LiveTalkingConfig {
  return {
    serviceUrl: config.serviceUrl.trim(),
    avatarId: config.avatarId.trim(),
    useStun: config.useStun,
  };
}

function sanitizeUe5Config(config: Ue5Config): Ue5Config {
  return {
    pixelStreamingUrl: config.pixelStreamingUrl.trim(),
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
      <Text fontSize="sm" fontWeight="medium" color="gray.700" overflowWrap="anywhere">
        {label}
      </Text>
      {children}
      {helper && (
        <Text fontSize="xs" color="gray.500" lineHeight="1.4" overflowWrap="anywhere">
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
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const [draftLiveTalking, setDraftLiveTalking] = useState<LiveTalkingConfig>(liveTalking);
  const [draftUe5, setDraftUe5] = useState<Ue5Config>(ue5);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestResult>(null);
  const liveTalkingRestoreConfigRef = useRef<LiveTalkingConfig | null>(null);
  const wasOpenRef = useRef(isOpen);
  const testRunRef = useRef(0);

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
    setTestResult(null);
    liveTalkingRestoreConfigRef.current = null;
  }, [isOpen, liveTalking, ue5]);

  const setPanelOpen = (nextOpen: boolean) => {
    if (open === undefined) {
      setInternalOpen(nextOpen);
    }

    onOpenChange?.(nextOpen);
  };

  const handleSave = () => {
    setLiveTalkingConfig(sanitizeLiveTalkingConfig(draftLiveTalking));
    setUe5Config(sanitizeUe5Config(draftUe5));
    liveTalkingRestoreConfigRef.current = null;
    setPanelOpen(false);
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
      liveTalkingRestoreConfigRef.current = liveTalkingRestoreConfigRef.current ?? liveTalking;
      setLiveTalkingConfig(nextConfig);
      await connectLiveTalking();
      if (testRunRef.current !== testRun) {
        return;
      }

      setTestResult({
        type: 'success',
        message: 'LiveTalking 连接成功。',
      });
    } catch (error) {
      if (testRunRef.current !== testRun) {
        return;
      }

      const message = getErrorMessage(error);
      console.error('LiveTalking test connection failed:', error);
      setTestResult({
        type: 'error',
        message: `LiveTalking 连接失败：${message}`,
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
      <DrawerContent w="full" maxW={{ base: '100%', md: '440px' }}>
        <DrawerHeader borderBottom="1px solid" borderColor="gray.100" pr="12">
          <DrawerTitle overflowWrap="anywhere">数字人设置</DrawerTitle>
          <DrawerCloseTrigger />
        </DrawerHeader>

        <DrawerBody p="0">
          <VStack align="stretch" gap="4" minW="0" p="4" bg="gray.50">
            <SettingsSection title="Live2D">
              <Text fontSize="sm" color="gray.600" lineHeight="1.5" overflowWrap="anywhere">
                模型选择沿用现有角色配置和 set-model-and-conf 流程；当前渲染器为 {mode}，状态为 {status}。
              </Text>
              <Text fontSize="xs" color="gray.500" lineHeight="1.4" overflowWrap="anywhere">
                {statusMessage}
              </Text>
            </SettingsSection>

            <SettingsSection title="LiveTalking">
              <SettingsField label="Service URL">
                <Input
                  value={draftLiveTalking.serviceUrl}
                  onChange={(event) => setDraftLiveTalking((current) => ({
                    ...current,
                    serviceUrl: event.target.value,
                  }))}
                  placeholder="http://localhost:8010"
                  bg="white"
                  minW="0"
                  w="100%"
                />
              </SettingsField>

              <SettingsField label="Avatar ID">
                <Input
                  value={draftLiveTalking.avatarId}
                  onChange={(event) => setDraftLiveTalking((current) => ({
                    ...current,
                    avatarId: event.target.value,
                  }))}
                  placeholder="wav2lip256_avatar1"
                  bg="white"
                  minW="0"
                  w="100%"
                />
              </SettingsField>

              <HStack justify="space-between" align="center" gap="4" minW="0">
                <Box minW="0">
                  <Text fontSize="sm" fontWeight="medium" color="gray.700" overflowWrap="anywhere">
                    使用 STUN
                  </Text>
                  <Text fontSize="xs" color="gray.500" lineHeight="1.4" overflowWrap="anywhere">
                    远端 WebRTC 连接需要穿透时开启。
                  </Text>
                </Box>
                <Switch
                  checked={draftLiveTalking.useStun}
                  onCheckedChange={(details) => setDraftLiveTalking((current) => ({
                    ...current,
                    useStun: details.checked,
                  }))}
                  flexShrink="0"
                />
              </HStack>

              <VStack align="stretch" gap="2" minW="0">
                <Button
                  colorPalette="teal"
                  variant="outline"
                  loading={isTesting || status === 'connecting'}
                  loadingText="测试中"
                  onClick={handleTestLiveTalking}
                  whiteSpace="normal"
                  lineHeight="1.2"
                >
                  测试连接
                </Button>
                {testResult && (
                  <Text
                    fontSize="sm"
                    color={testResult.type === 'error' ? 'red.600' : 'teal.700'}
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
                label="Pixel Streaming URL"
                helper="用于在数字人舞台中加载 UE5 Pixel Streaming 页面。"
              >
                <Input
                  value={draftUe5.pixelStreamingUrl}
                  onChange={(event) => setDraftUe5({ pixelStreamingUrl: event.target.value })}
                  placeholder="http://localhost:80"
                  bg="white"
                  minW="0"
                  w="100%"
                />
              </SettingsField>
            </SettingsSection>
          </VStack>
        </DrawerBody>

        <DrawerFooter
          borderTop="1px solid"
          borderColor="gray.100"
          gap="2"
          flexWrap="wrap"
        >
          <Button variant="outline" onClick={handleCancel}>
            取消
          </Button>
          <Button colorPalette="teal" onClick={handleSave}>
            保存
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </DrawerRoot>
  );
}

export default DigitalHumanSettings;
