import styled from '@emotion/styled';
import React from 'react';

const Icon = styled.svg`
  display: block;
  width: 100%;
  height: 100%;

  g {
    transform-origin: 41px 41px;
    transition:
      opacity 140ms ease,
      transform 220ms var(--transition-timing-settle);
  }

  g[data-hidden='true'] {
    opacity: 0;
    transform: scale(0.6);
  }
`;

/** The play disc, whose symbol turns into pause and back. */
export const PlayPauseIcon: React.FC<{ isPlaying: boolean }> = ({ isPlaying }) => (
  <Icon viewBox="0 0 82 82" aria-hidden="true">
    <circle cx="41" cy="41" r="41" fill="#DDDDDD" fillOpacity="0.07" />
    <g data-hidden={isPlaying} fill="#D9D9D9">
      <path d="M48 39.2679C49.3333 40.0377 49.3333 41.9623 48 42.7321L39 47.9282C37.6667 48.698 36 47.7358 36 46.1962L36 35.8038C36 34.2642 37.6667 33.302 39 34.0718L48 39.2679Z" />
    </g>
    <g data-hidden={!isPlaying} fill="#DDDDDD">
      <rect x="34" y="29" width="3" height="24" rx="1.5" />
      <rect x="45" y="29" width="3" height="24" rx="1.5" />
    </g>
  </Icon>
);
