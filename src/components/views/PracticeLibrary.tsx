import React from 'react';

import { IntakeProvider } from '../../context/IntakeContext';
import { LessonProvider } from '../../context/LessonContext';
import { LessonsProvider } from '../../context/LessonsContext';

import CatalogView from './CatalogView';
import InboxView from './InboxView';
import SessionsView from './SessionsView';

interface PracticeLibraryProps {
  view: 'catalog' | 'sessions' | 'inbox';
  onStartRun: () => void;
}

/** Catalog, Sessions and Inbox with the lesson and intake stores only they
 *  use. Shown only while __PRACTICE_LIBRARY__ is on. */
const PracticeLibrary: React.FC<PracticeLibraryProps> = ({ view, onStartRun }) => (
  <LessonsProvider>
    <IntakeProvider>
      <LessonProvider>
        {view === 'catalog' && <CatalogView onStartRun={onStartRun} />}
        {view === 'sessions' && <SessionsView onStartRun={onStartRun} />}
        {view === 'inbox' && <InboxView />}
      </LessonProvider>
    </IntakeProvider>
  </LessonsProvider>
);

export default PracticeLibrary;
