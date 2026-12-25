declare module "*.css";

declare module "*.svg?no-inline" {
  const url: string;
  export default url;
}

declare module "*.webp?no-inline" {
  const url: string;
  export default url;
}

declare module "*.webp?inline" {
  const address: string;
  export default address;
}
