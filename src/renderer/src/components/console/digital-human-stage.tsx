import {
  Badge,
  Box,
  Button,
  HStack,
  Input,
  Spinner,
  Stack,
  Text,
  VStack,
} from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Live2D } from "@/components/canvas/live2d";
import { useAvatarRenderer } from "@/context/avatar-renderer-context";
import {
  AvatarRendererMode,
  UeAvatarConnectionStatus,
} from "@/types/avatar-renderer";

const rendererModes: Array<{ mode: AvatarRendererMode; label: string }> = [
  { mode: "live2d", label: "Live2D" },
  { mode: "livetalking", label: "LiveTalking" },
  { mode: "ue5", label: "UE5" },
];

function getStatusPalette(status: string) {
  if (status === "error") {
    return "red";
  }

  if (status === "ready" || status === "speaking") {
    return "teal";
  }

  if (status === "connecting") {
    return "blue";
  }

  return "gray";
}

function getUeConnectionText(ueConnection: UeAvatarConnectionStatus) {
  if (ueConnection.connectedClients <= 0) {
    return "ws://127.0.0.1:10002";
  }

  return ueConnection.clients
    .map((client) => `${client.username}@${client.remote_address}`)
    .join(", ");
}

function getPixelStreamingHelpText(pixelStreamingUrl: string) {
  if (!pixelStreamingUrl.trim()) {
    return "未配置 Pixel Streaming 地址";
  }

  return `Pixel Streaming 页面：${pixelStreamingUrl.trim()}`;
}

function LiveTalkingVideo() {
  const { liveTalkingStream } = useAvatarRenderer();
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;

    if (!video) {
      return undefined;
    }

    video.srcObject = liveTalkingStream;

    return () => {
      if (video.srcObject === liveTalkingStream) {
        video.srcObject = null;
      }
    };
  }, [liveTalkingStream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      controls={false}
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        background: "#111827",
        display: "block",
      }}
    />
  );
}

function Live2DStageSlot() {
  const { t } = useTranslation();
  const hostRef = useRef<HTMLDivElement>(null);
  const [canMountLive2D, setCanMountLive2D] = useState(false);

  useEffect(() => {
    const updateMountState = () => {
      const existingCanvas = document.getElementById("canvas");
      setCanMountLive2D(
        !existingCanvas || Boolean(hostRef.current?.contains(existingCanvas)),
      );
    };

    updateMountState();
    const frame = window.requestAnimationFrame(updateMountState);
    const observer = new MutationObserver(updateMountState);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <Box ref={hostRef} h="100%" w="100%" minH="0" position="relative">
      {canMountLive2D ? (
        <Live2D stageMode />
      ) : (
        <VStack h="100%" justify="center" gap="2" px="6" textAlign="center">
          <Text fontWeight="semibold" color="gray.700">
            {t("console.stage.live2dMountedTitle")}
          </Text>
          <Text
            fontSize="sm"
            color="gray.500"
            maxW="420px"
            overflowWrap="anywhere"
          >
            {t("console.stage.live2dMountedDescription")}
          </Text>
        </VStack>
      )}
    </Box>
  );
}

export function DigitalHumanStage() {
  const { t } = useTranslation();
  const {
    mode,
    status,
    statusMessage,
    liveTalking,
    ue5,
    ueConnection,
    liveTalkingStream,
    setMode,
    setUe5Config,
    connectLiveTalking,
  } = useAvatarRenderer();
  const isConnectingLiveTalking =
    mode === "livetalking" && status === "connecting";

  const handleConnectLiveTalking = () => {
    connectLiveTalking().catch((error) => {
      console.error("LiveTalking connection failed:", error);
    });
  };

  return (
    <Box
      h="100%"
      minH="0"
      bg="white"
      border="1px solid"
      borderColor="gray.200"
      borderRadius="8px"
      overflow="hidden"
      display="flex"
      flexDirection="column"
    >
      <Stack
        direction={{ base: "column", md: "row" }}
        justify="space-between"
        align={{ base: "stretch", md: "flex-start" }}
        gap="3"
        px="4"
        py="3"
        borderBottom="1px solid"
        borderColor="gray.100"
      >
        <HStack gap="2" flexWrap="wrap" minW="0">
          {rendererModes.map((item) => (
            <Button
              key={item.mode}
              size="sm"
              minW="0"
              px="3"
              whiteSpace="nowrap"
              variant={mode === item.mode ? "solid" : "outline"}
              colorPalette={mode === item.mode ? "teal" : "gray"}
              onClick={() => setMode(item.mode)}
            >
              {item.label}
            </Button>
          ))}
        </HStack>
        <HStack
          gap="2"
          justify={{ base: "flex-start", md: "flex-end" }}
          minW="0"
          maxW={{ base: "100%", md: "55%" }}
          flex={{ base: "initial", md: "1" }}
          flexWrap="wrap"
        >
          <Badge colorPalette={getStatusPalette(status)} flexShrink="0">
            {status}
          </Badge>
          <Text
            fontSize="xs"
            color={status === "error" ? "red.600" : "gray.600"}
            lineClamp={2}
            textAlign="right"
            overflowWrap="anywhere"
          >
            {statusMessage}
          </Text>
          {mode === "ue5" && (
            <>
              <Badge
                colorPalette={
                  ueConnection.connectedClients > 0 ? "teal" : "red"
                }
                flexShrink="0"
              >
                {ueConnection.connectedClients > 0
                  ? "UE connected"
                  : "UE disconnected"}
              </Badge>
              <Text
                fontSize="xs"
                color={
                  ueConnection.connectedClients > 0 ? "teal.700" : "gray.500"
                }
                lineClamp={1}
                textAlign="right"
                overflowWrap="anywhere"
              >
                {getUeConnectionText(ueConnection)}
              </Text>
            </>
          )}
        </HStack>
      </Stack>

      <Box flex="1" minH="0" bg="gray.50" position="relative" overflow="hidden">
        <Box
          position="absolute"
          inset="0"
          visibility={mode === "live2d" ? "visible" : "hidden"}
          pointerEvents={mode === "live2d" ? "auto" : "none"}
        >
          <Live2DStageSlot />
        </Box>

        {mode === "livetalking" && (
          <VStack
            h="100%"
            gap="0"
            align="stretch"
            position="absolute"
            inset="0"
          >
            <Box flex="1" w="100%" minH="0" position="relative">
              <LiveTalkingVideo />
              {!liveTalkingStream && (
                <VStack
                  position="absolute"
                  inset="0"
                  justify="center"
                  gap="2"
                  bg="rgba(17, 24, 39, 0.72)"
                  color="white"
                  px="6"
                  textAlign="center"
                >
                  {isConnectingLiveTalking && <Spinner size="sm" />}
                  <Text fontSize="sm" fontWeight="semibold">
                    {isConnectingLiveTalking
                      ? t("console.stage.liveTalkingConnecting")
                      : t("console.stage.liveTalkingDisconnected")}
                  </Text>
                  <Text fontSize="xs" color="gray.200" lineClamp={2}>
                    {statusMessage}
                  </Text>
                </VStack>
              )}
            </Box>
            <HStack
              w="100%"
              p="3"
              gap="3"
              borderTop="1px solid"
              borderColor="gray.200"
              bg="white"
              align="center"
            >
              <Button
                size="sm"
                colorPalette="teal"
                loading={isConnectingLiveTalking}
                onClick={handleConnectLiveTalking}
                minW="fit-content"
                whiteSpace="normal"
                lineHeight="1.2"
              >
                {t("console.stage.connectLiveTalking")}
              </Button>
              <Text
                fontSize="sm"
                color="gray.600"
                minW="0"
                lineClamp={2}
                overflowWrap="anywhere"
              >
                {liveTalking.serviceUrl} · {liveTalking.avatarId}
              </Text>
            </HStack>
          </VStack>
        )}

        {mode === "ue5" && (
          <VStack
            h="100%"
            p="6"
            gap="4"
            align="stretch"
            minH="0"
            position="absolute"
            inset="0"
          >
            <VStack gap="1" textAlign="center" flexShrink="0">
              <Text fontWeight="semibold" color="gray.700">
                {t("console.stage.ue5PendingTitle")}
              </Text>
              <Text fontSize="sm" color="gray.500">
                {t("console.stage.ue5PendingDescription")}
              </Text>
            </VStack>
            <HStack
              w="100%"
              maxW="520px"
              alignSelf="center"
              justify="space-between"
              gap="3"
              px="3"
              py="2"
              bg="white"
              border="1px solid"
              borderColor={
                ueConnection.connectedClients > 0 ? "teal.200" : "red.200"
              }
              borderRadius="6px"
              flexShrink="0"
            >
              <HStack gap="2" flexShrink="0">
                <Text fontSize="sm" fontWeight="semibold" color="gray.700">
                  UE 连接
                </Text>
                <Badge
                  colorPalette={
                    ueConnection.connectedClients > 0 ? "teal" : "red"
                  }
                >
                  {ueConnection.connectedClients > 0 ? "已连接" : "未连接"}
                </Badge>
              </HStack>
              <Text
                fontSize="xs"
                color={
                  ueConnection.connectedClients > 0 ? "teal.700" : "gray.500"
                }
                textAlign="right"
                lineClamp={1}
                overflowWrap="anywhere"
                minW="0"
              >
                {getUeConnectionText(ueConnection)}
              </Text>
            </HStack>
            <Input
              value={ue5.pixelStreamingUrl}
              onChange={(event) =>
                setUe5Config({
                  ...ue5,
                  pixelStreamingUrl: event.target.value,
                })
              }
              placeholder="http://127.0.0.1:80"
              maxW="420px"
              alignSelf="center"
              bg="white"
              flexShrink="0"
            />
            {ue5.pixelStreamingUrl && (
              <Box
                w="100%"
                flex="1"
                minH="0"
                bg="black"
                overflow="hidden"
                position="relative"
              >
                <iframe
                  src={ue5.pixelStreamingUrl}
                  title="UE5 Pixel Streaming"
                  sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
                  style={{
                    width: "100%",
                    height: "100%",
                    border: 0,
                    display: "block",
                  }}
                />
                <Text
                  position="absolute"
                  left="3"
                  bottom="3"
                  maxW="calc(100% - 24px)"
                  px="2"
                  py="1"
                  bg="rgba(17, 24, 39, 0.78)"
                  color="white"
                  fontSize="xs"
                  lineClamp={1}
                  overflowWrap="anywhere"
                  pointerEvents="none"
                >
                  {getPixelStreamingHelpText(ue5.pixelStreamingUrl)}
                </Text>
              </Box>
            )}
          </VStack>
        )}
      </Box>
    </Box>
  );
}
