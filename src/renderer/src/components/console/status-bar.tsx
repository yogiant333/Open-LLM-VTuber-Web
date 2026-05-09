import {
  Badge,
  Box,
  Button,
  HStack,
  Stack,
  Text,
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import { useAiState } from '@/context/ai-state-context';
import { useAvatarRenderer } from '@/context/avatar-renderer-context';
import { useGroup } from '@/context/group-context';
import { useWebSocket } from '@/context/websocket-context';

function getWsPalette(wsState: string) {
  if (wsState === 'OPEN') {
    return 'teal';
  }

  if (wsState === 'CONNECTING') {
    return 'blue';
  }

  return 'red';
}

function getAiPalette(aiState: string) {
  if (aiState === 'thinking-speaking') {
    return 'purple';
  }

  if (aiState === 'listening') {
    return 'blue';
  }

  if (aiState === 'loading') {
    return 'orange';
  }

  if (aiState === 'interrupted') {
    return 'red';
  }

  return 'gray';
}

function getRendererPalette(status: string) {
  if (status === 'error') {
    return 'red';
  }

  if (status === 'ready' || status === 'speaking') {
    return 'teal';
  }

  if (status === 'connecting') {
    return 'blue';
  }

  return 'gray';
}

export function StatusBar({ onSettingsOpen }: { onSettingsOpen: () => void }) {
  const { t } = useTranslation();
  const { aiState } = useAiState();
  const { wsState, wsUrl, reconnect } = useWebSocket();
  const { mode, status, statusMessage } = useAvatarRenderer();
  const { groupMembers, isOwner } = useGroup();

  return (
    <Box
      as="header"
      w="100%"
      px={{ base: '3', md: '4' }}
      py="2"
      bg="white"
      borderBottom="1px solid"
      borderColor="gray.200"
      flexShrink="0"
    >
      <Stack
        direction={{ base: 'column', md: 'row' }}
        align={{ base: 'stretch', md: 'center' }}
        justify="space-between"
        gap="2"
        minW="0"
      >
        <HStack gap="2" flexWrap="wrap" minW="0">
          <Badge colorPalette={getWsPalette(wsState)} flexShrink="0">
            WS {wsState}
          </Badge>
          <Badge colorPalette={getAiPalette(aiState)} flexShrink="0">
            AI {aiState}
          </Badge>
          <Badge colorPalette={getRendererPalette(status)} flexShrink="0">
            {mode} {status}
          </Badge>
          <Badge colorPalette={isOwner ? 'teal' : 'gray'} flexShrink="0">
            {t('console.status.members', { count: groupMembers.length })}
          </Badge>
        </HStack>

        <Stack
          direction={{ base: 'column', md: 'row' }}
          gap="2"
          align={{ base: 'stretch', md: 'center' }}
          justify="flex-end"
          minW="0"
          w={{ base: '100%', md: 'auto' }}
        >
          <HStack gap="2" minW="0" flexWrap="wrap">
            <Text
              fontSize="xs"
              color="gray.500"
              lineClamp={1}
              overflowWrap="anywhere"
              minW="0"
              flex="1 1 170px"
            >
              {wsUrl}
            </Text>
            <Text
              fontSize="xs"
              color={status === 'error' ? 'red.600' : 'gray.600'}
              lineClamp={1}
              overflowWrap="anywhere"
              minW="0"
              flex="1 1 110px"
            >
              {statusMessage}
            </Text>
          </HStack>
          <HStack gap="2" flexShrink="0" flexWrap="wrap">
            <Button size="sm" variant="outline" flexShrink="0" onClick={reconnect}>
              {t('console.status.refresh')}
            </Button>
            <Button size="sm" variant="outline" flexShrink="0" onClick={onSettingsOpen}>
              {t('common.settings')}
            </Button>
          </HStack>
        </Stack>
      </Stack>
    </Box>
  );
}
