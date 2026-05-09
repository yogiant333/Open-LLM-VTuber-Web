import { Box, Grid, GridItem, Stack } from '@chakra-ui/react';
import { useState } from 'react';
import { ChatConsole } from './chat-console';
import { DigitalHumanSettings } from './digital-human-settings';
import { DigitalHumanStage } from './digital-human-stage';
import { SessionSidebar } from './session-sidebar';
import { StatusBar } from './status-bar';

export function ConsoleShell() {
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <Box h="100%" minH="0" bg="gray.100" display="flex" flexDirection="column" overflow="hidden">
      <StatusBar onSettingsOpen={() => setSettingsOpen(true)} />
      <Box flex="1" minH="0" overflow={{ base: 'auto', lg: 'hidden' }}>
        <Stack direction={{ base: 'column', lg: 'row' }} minH="0" h={{ base: 'auto', lg: '100%' }} gap="0">
          <SessionSidebar onSettingsOpen={() => setSettingsOpen(true)} />
          <Grid
            flex="1"
            minH={{ base: '720px', lg: '0' }}
            minW="0"
            gap="3"
            p="3"
            templateColumns={{ base: '1fr', xl: 'minmax(360px, 0.9fr) minmax(420px, 1.1fr)' }}
            templateRows={{ base: 'minmax(320px, 44vh) minmax(320px, 1fr)', xl: 'minmax(0, 1fr)' }}
            overflow="hidden"
          >
            <GridItem minH="0" minW="0">
              <DigitalHumanStage />
            </GridItem>
            <GridItem minH="0" minW="0" rowSpan={{ base: 1, xl: 2 }}>
              <ChatConsole />
            </GridItem>
          </Grid>
        </Stack>
      </Box>
      <DigitalHumanSettings
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
      />
    </Box>
  );
}
