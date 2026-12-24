// Pixel icons from pixelarticons (https://pixelarticons.com), MIT License, Copyright (c) 2019 Gerrit Halfmann.
// They are drawn on a 24px grid, so they only show at 24px or 48px: any other size would blur the pixels.
// The names are what each icon means here, so a page imports `Trophy` from this file and never the package itself.
import type { JSX, SVGProps } from 'react';
import { ArrowRight as ArrowRightSvg } from 'pixelarticons/react/ArrowRight.js';
import { Article } from 'pixelarticons/react/Article.js';
import { BookOpen } from 'pixelarticons/react/BookOpen.js';
import { Bookmark as BookmarkSvg } from 'pixelarticons/react/Bookmark.js';
import { Bug as BugSvg } from 'pixelarticons/react/Bug.js';
import { Chart } from 'pixelarticons/react/Chart.js';
import { Check as CheckSvg } from 'pixelarticons/react/Check.js';
import { CheckboxOn } from 'pixelarticons/react/CheckboxOn.js';
import { Close } from 'pixelarticons/react/Close.js';
import { Cloud as CloudSvg } from 'pixelarticons/react/Cloud.js';
import { Code as CodeSvg } from 'pixelarticons/react/Code.js';
import { ColorsSwatch } from 'pixelarticons/react/ColorsSwatch.js';
import { Comment } from 'pixelarticons/react/Comment.js';
import { Copy as CopySvg } from 'pixelarticons/react/Copy.js';
import { Database as DatabaseSvg } from 'pixelarticons/react/Database.js';
import { Expand as ExpandSvg } from 'pixelarticons/react/Expand.js';
import { ExternalLink as ExternalLinkSvg } from 'pixelarticons/react/ExternalLink.js';
import { FileText as FileTextSvg } from 'pixelarticons/react/FileText.js';
import { Flag as FlagSvg } from 'pixelarticons/react/Flag.js';
import { GitBranch as GitBranchSvg } from 'pixelarticons/react/GitBranch.js';
import { Image as ImageSvg } from 'pixelarticons/react/Image.js';
import { Lightbulb } from 'pixelarticons/react/Lightbulb.js';
import { Logout } from 'pixelarticons/react/Logout.js';
import { Map as MapSvg } from 'pixelarticons/react/Map.js';
import { Menu as MenuSvg } from 'pixelarticons/react/Menu.js';
import { Mic as MicSvg } from 'pixelarticons/react/Mic.js';
import { PartyPopper as PartyPopperSvg } from 'pixelarticons/react/PartyPopper.js';
import { PenSquare } from 'pixelarticons/react/PenSquare.js';
import { Plus as PlusSvg } from 'pixelarticons/react/Plus.js';
import { Robot } from 'pixelarticons/react/Robot.js';
import { AiScan } from 'pixelarticons/react/AiScan.js';
import { Search as SearchSvg } from 'pixelarticons/react/Search.js';
import { Send as SendSvg } from 'pixelarticons/react/Send.js';
import { Shield } from 'pixelarticons/react/Shield.js';
import { SpeedFast } from 'pixelarticons/react/SpeedFast.js';
import { Star as StarSvg } from 'pixelarticons/react/Star.js';
import { Target as TargetSvg } from 'pixelarticons/react/Target.js';
import { Trophy as TrophySvg } from 'pixelarticons/react/Trophy.js';
import { Upload as UploadSvg } from 'pixelarticons/react/Upload.js';
import { User as UserSvg } from 'pixelarticons/react/User.js';
import { Users as UsersSvg } from 'pixelarticons/react/Users.js';
import { WarningDiamond } from 'pixelarticons/react/WarningDiamond.js';
import { Zap as ZapSvg } from 'pixelarticons/react/Zap.js';

type Svg = (props: SVGProps<SVGSVGElement>) => JSX.Element;
export type IconProps = Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> & { size?: number };
export type Icon = (props: IconProps) => JSX.Element;

const px = (Drawn: Svg): Icon => function PixelIcon({ size = 24, ...props }) {
  const side = size > 32 ? 48 : 24;
  return <Drawn width={side} height={side} shapeRendering="crispEdges" focusable="false" {...props} />;
};

// Drawn here, as the package has no sidebar icon: a window with a side panel, and an arrow for the way it will move
const sidebar = (arrow: string): Svg => props => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d={`M4 4h16v2H4zM4 18h16v2H4zM2 6h2v12H2zM20 6h2v12h-2zM8 6h2v12H8z${arrow}`} />
  </svg>
);

// Navigation
export const Challenges = px(MapSvg); // a treasure map: every quest on offer
export const Bookmark = px(BookmarkSvg);
export const Users = px(UsersSvg);
export const News = px(Article);
export const Trophy = px(TrophySvg);
export const User = px(UserSvg);
export const Plus = px(PlusSvg);
export const Review = px(CheckboxOn);
export const SignOut = px(Logout);
export const Menu = px(MenuSvg);
export const Collapse = px(sidebar('M13 11h2v2h-2zM15 9h2v2h-2zM15 13h2v2h-2z'));
export const Expand = px(sidebar('M15 11h2v2h-2zM13 9h2v2h-2zM13 13h2v2h-2z'));

// Actions and states
export const X = px(Close);
export const Enlarge = px(ExpandSvg);
export const Check = px(CheckSvg);
export const Copy = px(CopySvg);
export const Search = px(SearchSvg);
export const Send = px(SendSvg);
export const Upload = px(UploadSvg);
export const ExternalLink = px(ExternalLinkSvg);
export const Warning = px(WarningDiamond);
export const Celebrate = px(PartyPopperSvg);
export const CommentIcon = px(Comment);
export const ArrowRight = px(ArrowRightSvg);
export const FileText = px(FileTextSvg);
export const ImageIcon = px(ImageSvg);
export const Target = px(TargetSvg);

// Badges
export const Flag = px(FlagSvg);
export const Star = px(StarSvg);
export const Zap = px(ZapSvg);

// Challenge subjects, see ChallengeIcon
export const Bot = px(Robot);
export const Idea = px(Lightbulb);
export const Bug = px(BugSvg);
export const ChartIcon = px(Chart);
export const Cloud = px(CloudSvg);
export const Code = px(CodeSvg);
export const Database = px(DatabaseSvg);
export const Pen = px(PenSquare);
export const ScanDoc = px(AiScan);
export const Speed = px(SpeedFast);
export const Branch = px(GitBranchSvg);
export const Learn = px(BookOpen);
export const Mic = px(MicSvg);
export const Palette = px(ColorsSwatch);
export const ShieldIcon = px(Shield);
