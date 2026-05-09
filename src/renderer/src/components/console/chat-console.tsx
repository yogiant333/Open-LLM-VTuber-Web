import {
  Badge,
  Box,
  HStack,
  IconButton,
  Spinner,
  Text,
  Textarea,
  VStack,
} from '@chakra-ui/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BsMicFill, BsMicMuteFill, BsSendFill } from 'react-icons/bs';
import { FaCheck, FaTimes, FaTools } from 'react-icons/fa';
import { IoHandRightSharp } from 'react-icons/io5';
import { useTranslation } from 'react-i18next';
import { useChatHistory } from '@/context/chat-history-context';
import { useFooter } from '@/hooks/footer/use-footer';
import type { Message } from '@/services/websocket-service';

function getToolPalette(status?: Message['status']) {
  if (status === 'completed') {
    return 'teal';
  }

  if (status === 'error') {
    return 'red';
  }

  return 'blue';
}

function ToolMessage({ message }: { message: Message }) {
  const { t } = useTranslation();

  return (
    <HStack
      align="center"
      gap="2"
      p="2"
      borderRadius="8px"
      bg="gray.50"
      border="1px solid"
      borderColor="gray.200"
      maxW="100%"
    >
      <FaTools />
      <Text fontSize="sm" color="gray.700" lineClamp={2} overflowWrap="anywhere" minW="0">
        {message.name || 'AI'} {message.status === 'running' ? t('console.chat.toolUsing') : t('console.chat.toolUsed')} {message.tool_name}
      </Text>
      <Badge colorPalette={getToolPalette(message.status)} flexShrink="0">
        {message.status}
      </Badge>
      {message.status === 'running' && <Spinner size="xs" flexShrink="0" />}
      {message.status === 'completed' && <FaCheck />}
      {message.status === 'error' && <FaTimes />}
    </HStack>
  );
}

function ChatBubble({ message }: { message: Message }) {
  const { t } = useTranslation();
  const isHuman = message.role === 'human';

  if (message.type === 'tool_call_status') {
    return <ToolMessage message={message} />;
  }

  return (
    <Box
      alignSelf={isHuman ? 'flex-end' : 'flex-start'}
      maxW={{ base: '92%', md: '76%' }}
      px="3"
      py="2"
      bg={isHuman ? 'teal.500' : 'white'}
      color={isHuman ? 'white' : 'gray.800'}
      border="1px solid"
      borderColor={isHuman ? 'teal.500' : 'gray.200'}
      borderRadius="8px"
      boxShadow="sm"
    >
      <HStack justify="space-between" align="center" gap="3" mb="1">
        <Text fontSize="xs" fontWeight="semibold" opacity={0.85} lineClamp={1} minW="0">
          {isHuman ? t('console.chat.you') : message.name || 'AI'}
        </Text>
        <Text fontSize="xs" opacity={0.7} flexShrink="0">
          {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </HStack>
      <Text whiteSpace="pre-wrap" overflowWrap="anywhere" fontSize="sm" lineHeight="1.55">
        {message.content}
      </Text>
    </Box>
  );
}

export function ChatConsole() {
  const { t } = useTranslation();
  const { messages } = useChatHistory();
  const {
    inputValue,
    handleInputChange,
    handleSend,
    handleCompositionStart,
    handleCompositionEnd,
    handleInterrupt,
    handleMicToggle,
    micOn,
  } = useFooter();
  const [isSending, setIsSending] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const visibleMessages = useMemo(
    () => messages.filter((message) => (
      Boolean(message.content)
      || message.type === 'tool_call_status'
    )),
    [messages],
  );

  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [visibleMessages.length]);

  const handleConsoleSend = async () => {
    if (isSending || !inputValue.trim()) {
      return;
    }

    setIsSending(true);
    try {
      await handleSend();
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Box
      h="100%"
      minH="0"
      bg="gray.100"
      border="1px solid"
      borderColor="gray.200"
      borderRadius="8px"
      overflow="hidden"
      display="flex"
      flexDirection="column"
    >
      <HStack px="4" py="3" borderBottom="1px solid" borderColor="gray.200" bg="white" flexShrink="0">
        <Box minW="0" flex="1">
          <Text fontWeight="semibold" color="gray.800" lineClamp={1}>
            {t('console.chat.title')}
          </Text>
          <Text fontSize="xs" color="gray.500" lineClamp={1}>
            {t('console.chat.messageCount', { count: visibleMessages.length })}
          </Text>
        </Box>
      </HStack>

      <VStack ref={listRef} align="stretch" gap="3" p="4" flex="1" minH="0" overflowY="auto">
        {visibleMessages.length === 0 ? (
          <Box m="auto" textAlign="center" color="gray.500" px="4">
            <Text fontSize="sm">{t('console.chat.empty')}</Text>
          </Box>
        ) : (
          visibleMessages.map((message) => (
            <ChatBubble key={message.id} message={message} />
          ))
        )}
      </VStack>

      <Box p="3" bg="white" borderTop="1px solid" borderColor="gray.200" flexShrink="0">
        <HStack align="flex-end" gap="2">
          <IconButton
            aria-label={micOn ? t('console.chat.turnMicOff') : t('console.chat.turnMicOn')}
            colorPalette={micOn ? 'teal' : 'red'}
            variant="solid"
            flexShrink="0"
            onClick={handleMicToggle}
          >
            {micOn ? <BsMicFill /> : <BsMicMuteFill />}
          </IconButton>
          <IconButton
            aria-label={t('console.chat.interruptOrTriggerAi')}
            colorPalette="yellow"
            variant="solid"
            flexShrink="0"
            onClick={handleInterrupt}
          >
            <IoHandRightSharp />
          </IconButton>
          <Textarea
            value={inputValue}
            onChange={handleInputChange}
            onKeyDown={(event) => {
              if (isSending) {
                event.preventDefault();
                return;
              }

              if (!isComposing && event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                handleConsoleSend();
              }
            }}
            onCompositionStart={() => {
              setIsComposing(true);
              handleCompositionStart();
            }}
            onCompositionEnd={() => {
              setIsComposing(false);
              handleCompositionEnd();
            }}
            placeholder={t('console.chat.inputPlaceholder')}
            minH="44px"
            maxH="120px"
            resize="vertical"
            fontSize="sm"
            lineHeight="1.4"
          />
          <IconButton
            aria-label={t('console.chat.sendMessage')}
            colorPalette="teal"
            variant="solid"
            flexShrink="0"
            loading={isSending}
            disabled={!inputValue.trim() || isSending}
            onClick={handleConsoleSend}
          >
            <BsSendFill />
          </IconButton>
        </HStack>
      </Box>
    </Box>
  );
}
