declare module 'sql.js' {
  interface SqlJsStatic {
    (config?: any): Promise<any>;
  }
  const initSqlJs: SqlJsStatic;
  export default initSqlJs;
}