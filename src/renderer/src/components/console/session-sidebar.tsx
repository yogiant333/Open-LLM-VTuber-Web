import {
  Badge,
  Box,
  Button,
  HStack,
  IconButton,
  Stack,
  Text,
  VStack,
} from '@chakra-ui/react';
import { formatDistanceToNow } from 'date-fns';
import { KeyboardEvent, MouseEvent } from 'react';
import { FiPlus, FiSettings, FiTrash2 } from 'react-icons/fi';
import { useGroup } from '@/context/group-context';
import type { HistoryInfo } from '@/context/websocket-context';
import { useHistoryDrawer } from '@/hooks/sidebar/use-history-drawer';
import { useSidebar } from '@/hooks/sidebar/use-sidebar';

function formatTimestamp(timestamp: string | null) {
  if (!timestamp) {
    return 'No messages';
  }

  return formatDistanceToNow(new Date(timestamp), { addSuffix: true });
}

function SessionItem({
  history,
  selected,
  latestMessage,
  onSelect,
  onDelete,
}: {
  history: HistoryInfo;
  selected: boolean;
  latestMessage: { content: string; timestamp: string | null };
  onSelect: () => void;
  onDelete: (event: MouseEvent) => void;
}) {
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect();
    }
  };

  return (
    <Box
      role="button"
      tabIndex={0}
      w="100%"
      textAlign="left"
      p="3"
      border="1px solid"
      borderColor={selected ? 'teal.300' : 'gray.200'}
      bg={selected ? 'teal.50' : 'white'}
      borderRadius="8px"
      cursor="pointer"
      onClick={onSelect}
      onKeyDown={handleKeyDown}
      _hover={{ borderColor: selected ? 'teal.400' : 'gray.300', bg: selected ? 'teal.50' : 'gray.50' }}
    >
      <HStack justify="space-between" gap="2" align="flex-start">
        <Box minW="0">
          <Text fontSize="sm" fontWeight="semibold" color="gray.700" lineClamp={1}>
            {history.uid}
          </Text>
          <Text fontSize="xs" color="gray.500" lineClamp={1}>
            {formatTimestamp(latestMessage.timestamp)}
          </Text>
        </Box>
        <IconButton
          aria-label="Delete session"
          size="xs"
          variant="ghost"
          colorPalette="red"
          disabled={selected}
          flexShrink="0"
          onClick={onDelete}
        >
          <FiTrash2 />
        </IconButton>
      </HStack>

      <Text mt="2" fontSize="sm" color="gray.600" lineClamp={2} overflowWrap="anywhere">
        {latestMessage.content || 'No messages yet'}
      </Text>
    </Box>
  );
}

export function SessionSidebar({ onSettingsOpen }: { onSettingsOpen: () => void }) {
  const {
    historyList,
    currentHistoryUid,
    fetchAndSetHistory,
    deleteHistory,
    getLatestMessageContent,
  } = useHistoryDrawer();
  const { createNewHistory } = useSidebar();
  const { sortedGroupMembers, selfUid, isOwner } = useGroup();

  return (
    <Box
      as="aside"
      h={{ base: 'auto', lg: '100%' }}
      maxH={{ base: '280px', lg: 'none' }}
      minH="0"
      w={{ base: '100%', lg: '280px' }}
      minW={{ base: '0', lg: '240px' }}
      bg="gray.50"
      borderRight={{ base: 'none', lg: '1px solid' }}
      borderBottom={{ base: '1px solid', lg: 'none' }}
      borderColor="gray.200"
      display="flex"
      flexDirection="column"
      overflow="hidden"
    >
      <Stack p="3" gap="3" borderBottom="1px solid" borderColor="gray.200" flexShrink="0">
        <HStack justify="space-between" gap="2">
          <Box minW="0">
            <Text fontWeight="semibold" color="gray.800" lineClamp={1}>
              Sessions
            </Text>
            <Text fontSize="xs" color="gray.500" lineClamp={1}>
              {historyList.length} saved histories
            </Text>
          </Box>
          <Button
            size="sm"
            colorPalette="teal"
            minW="0"
            flexShrink="0"
            onClick={createNewHistory}
          >
            <FiPlus />
            New
          </Button>
        </HStack>
        <Button size="sm" variant="outline" onClick={onSettingsOpen}>
          <FiSettings />
          Digital human settings
        </Button>
      </Stack>

      <VStack align="stretch" gap="2" p="3" overflowY="auto" minH="0" flex="1">
        {historyList.length === 0 ? (
          <Box p="3" borderRadius="8px" bg="white" border="1px solid" borderColor="gray.200">
            <Text fontSize="sm" color="gray.500">
              No saved sessions.
            </Text>
          </Box>
        ) : (
          historyList.map((history) => (
            <SessionItem
              key={history.uid}
              history={history}
              selected={currentHistoryUid === history.uid}
              latestMessage={getLatestMessageContent(history)}
              onSelect={() => fetchAndSetHistory(history.uid)}
              onDelete={(event) => {
                event.stopPropagation();
                deleteHistory(history.uid);
              }}
            />
          ))
        )}
      </VStack>

      <Stack p="3" gap="2" borderTop="1px solid" borderColor="gray.200" flexShrink="0">
        <HStack justify="space-between" gap="2">
          <Text fontSize="sm" fontWeight="semibold" color="gray.700" lineClamp={1}>
            Group
          </Text>
          <Badge colorPalette={isOwner ? 'teal' : 'gray'} flexShrink="0">
            {isOwner ? 'Owner' : 'Member'}
          </Badge>
        </HStack>
        <VStack align="stretch" gap="1" maxH="110px" overflowY="auto">
          {sortedGroupMembers.length === 0 ? (
            <Text fontSize="xs" color="gray.500">
              No active group members.
            </Text>
          ) : (
            sortedGroupMembers.map((member) => (
              <HStack key={member} gap="2" minW="0">
                <Badge colorPalette={member === selfUid ? 'teal' : 'gray'} flexShrink="0">
                  {member === selfUid ? 'You' : 'Peer'}
                </Badge>
                <Text fontSize="xs" color="gray.600" lineClamp={1} overflowWrap="anywhere" minW="0">
                  {member}
                </Text>
              </HStack>
            ))
          )}
        </VStack>
      </Stack>
    </Box>
  );
}
