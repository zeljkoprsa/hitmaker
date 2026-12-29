import styled from '@emotion/styled';
import React from 'react';

/**
 * The public guide page (guide.html), shown inside the app. It is a page of its
 * own so search engines and AI assistants can read it, and showing it in a frame
 * keeps one copy of the text and leaves a playing click alone.
 */

const Wrap = styled.div`
  flex: 1;
  position: relative;
`;

const Frame = styled.iframe`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
`;

export const GuideView: React.FC = () => (
  <Wrap>
    <Frame src="/guide.html" title="Guide" />
  </Wrap>
);
